import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import JSZip from 'jszip';
import { Resend } from 'resend';
import { queryFirebird } from '@/lib/firebird/client';
import { getHostPreferences } from '@/lib/firebird/preferences';

interface NotaRow {
  MODELO: string;
  ID: number;
  NUMERO: number;
  DATA_EMISSAO: string;
  CHAVE_ACESSO: string;
  VALOR_FINAL: number;
  STATUS: string;
  CLIENTE: string;
}

function collectXmlFiles(baseDir: string): string[] {
  const folders = ['XML', 'XML_NFCe', 'XML_NFSe', 'XML_MDFe', 'XML_CTE', 'XML_Fornecedores'];
  const found: string[] = [];

  const walk = (dir: string, depth = 0) => {
    if (depth > 4 || !fs.existsSync(dir)) return;
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const e of entries) {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) {
          walk(full, depth + 1);
        } else if (e.isFile() && e.name.toLowerCase().endsWith('.xml')) {
          found.push(full);
        }
      }
    } catch {
      // ignore permission errors
    }
  };

  for (const sub of folders) {
    walk(path.join(baseDir, sub));
  }
  // Caso o usuário tenha apontado direto uma pasta com XMLs dentro
  if (found.length === 0) {
    walk(baseDir, 0);
  }
  return found;
}

function buildMonthBounds(year: number, month: number) {
  const lastDay = new Date(year, month, 0).getDate();
  const mm = String(month).padStart(2, '0');
  return {
    dtIni: `01.${mm}.${year}`,
    dtFim: `${String(lastDay).padStart(2, '0')}.${mm}.${year}`,
    ymDash: `${year}-${mm}`,
    ymCompact: `${year}${mm}`,
  };
}

async function getMonthlyXmlData(year: number, month: number, modelo: string) {
  const { dtIni, dtFim, ymDash, ymCompact } = buildMonthBounds(year, month);
  const prefs = getHostPreferences();

  const queries: Promise<NotaRow[]>[] = [];

  if (modelo === 'TODOS' || modelo === 'NFCE') {
    queries.push(
      queryFirebird<NotaRow>(
        `SELECT 'NFCE' AS MODELO, N.ID, N.NFCE_NUMERO AS NUMERO,
         COALESCE(N.NFCE_DATA_EMISSAO, N.DATA_VENDA) AS DATA_EMISSAO,
         COALESCE(N.NFCE_CHAVE_ACESSO, '') AS CHAVE_ACESSO,
         COALESCE(N.VALOR_FINAL, 0) AS VALOR_FINAL,
         COALESCE(N.NFCE_STATUS, '') AS STATUS,
         COALESCE(C.CLIENTE, N.NOME_CLIENTE, 'CONSUMIDOR') AS CLIENTE
         FROM NFCE N
         LEFT JOIN CLIENTES C ON C.ID_CLIENTE = N.ID_CLIENTE
         WHERE COALESCE(N.NFCE_DATA_EMISSAO, N.DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}'
         ORDER BY 3 ASC`
      )
    );
  }

  if (modelo === 'TODOS' || modelo === 'NFE') {
    queries.push(
      queryFirebird<NotaRow>(
        `SELECT 'NFE' AS MODELO, N.ID, N.NFE_NUMERO AS NUMERO,
         COALESCE(N.NFE_DATA_EMISSAO, N.DATA_VENDA) AS DATA_EMISSAO,
         COALESCE(N.NFE_CHAVE_ACESSO, '') AS CHAVE_ACESSO,
         COALESCE(N.VALOR_FINAL, 0) AS VALOR_FINAL,
         COALESCE(N.NFE_STATUS, '') AS STATUS,
         COALESCE(C.CLIENTE, 'DESTINATARIO') AS CLIENTE
         FROM NFE N
         LEFT JOIN CLIENTES C ON C.ID_CLIENTE = N.ID_CLIENTE
         WHERE COALESCE(N.NFE_DATA_EMISSAO, N.DATA_VENDA) BETWEEN '${dtIni}' AND '${dtFim}'
         ORDER BY 3 ASC`
      )
    );
  }

  const results = await Promise.all(queries);
  const notas = results.flat();

  const allXmlPaths = collectXmlFiles(prefs.xmlBaseDir);
  const matchedPaths = new Set<string>();

  const chaveMap = new Map<string, string>();
  for (const fp of allXmlPaths) {
    const base = path.basename(fp);
    const keyMatch = base.match(/\d{44}/);
    if (keyMatch) {
      chaveMap.set(keyMatch[0], fp);
    }
    // Também inclui XMLs dentro de pastas YYYYMM ou com data do mês
    if (fp.includes(ymCompact) || fp.includes(ymDash)) {
      matchedPaths.add(fp);
    } else {
      try {
        const st = fs.statSync(fp);
        const modYm = `${st.mtime.getFullYear()}-${String(st.mtime.getMonth() + 1).padStart(2, '0')}`;
        if (modYm === ymDash) {
          matchedPaths.add(fp);
        }
      } catch {}
    }
  }

  const enrichedNotas = notas.map((n) => {
    const chave = String(n.CHAVE_ACESSO || '').trim();
    const xmlPath = chave ? chaveMap.get(chave) || null : null;
    if (xmlPath) matchedPaths.add(xmlPath);
    return {
      ...n,
      XML_ENCONTRADO: Boolean(xmlPath),
      XML_ARQUIVO: xmlPath ? path.basename(xmlPath) : null,
    };
  });

  return {
    notas: enrichedNotas,
    xmlFiles: Array.from(matchedPaths),
    xmlBaseDir: prefs.xmlBaseDir,
  };
}

async function buildMonthlyZipBuffer(year: number, month: number, modelo: string) {
  const data = await getMonthlyXmlData(year, month, modelo);
  const zip = new JSZip();
  const xmlFolder = zip.folder('XMLs');

  for (const fp of data.xmlFiles) {
    try {
      const content = fs.readFileSync(fp);
      xmlFolder?.file(path.basename(fp), content);
    } catch {}
  }

  // Inclui planilha CSV resumo das notas do mês para conferência da contabilidade
  const csvHeader = 'MODELO;NUMERO;DATA_EMISSAO;CHAVE_ACESSO;VALOR_FINAL;STATUS;CLIENTE;XML_ENCONTRADO\n';
  const csvRows = data.notas
    .map(
      (n) =>
        `${n.MODELO};${n.NUMERO};${String(n.DATA_EMISSAO).slice(0, 10)};${n.CHAVE_ACESSO};${Number(
          n.VALOR_FINAL || 0
        ).toFixed(2)};${n.STATUS};"${String(n.CLIENTE || '').replace(/"/g, '')}";${
          n.XML_ENCONTRADO ? 'SIM' : 'NAO'
        }`
    )
    .join('\n');
  zip.file(`resumo_notas_${year}_${String(month).padStart(2, '0')}.csv`, '\uFEFF' + csvHeader + csvRows);

  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  return { buffer, data };
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const now = new Date();
    const year = Number(searchParams.get('year') || now.getFullYear());
    const month = Number(searchParams.get('month') || now.getMonth() + 1);
    const modelo = (searchParams.get('modelo') || 'TODOS').toUpperCase();
    const download = searchParams.get('download');

    if (download === 'zip') {
      const { buffer } = await buildMonthlyZipBuffer(year, month, modelo);
      const filename = `XMLs_${year}_${String(month).padStart(2, '0')}.zip`;
      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': 'application/zip',
          'Content-Disposition': `attachment; filename="${filename}"`,
        },
      });
    }

    const data = await getMonthlyXmlData(year, month, modelo);
    return NextResponse.json({
      year,
      month,
      modelo,
      totalNotas: data.notas.length,
      totalXmlsEncontrados: data.xmlFiles.length,
      xmlBaseDir: data.xmlBaseDir,
      notas: data.notas,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao listar XMLs do mês.' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const year = Number(body.year);
    const month = Number(body.month);
    const modelo = String(body.modelo || 'TODOS').toUpperCase();
    const prefs = getHostPreferences();
    const targetEmail = String(body.email || prefs.accountingEmail || '').trim();

    if (!targetEmail) {
      return NextResponse.json(
        { error: 'Informe o e-mail da contabilidade para enviar.' },
        { status: 400 }
      );
    }

    if (!prefs.resendApiKey) {
      return NextResponse.json(
        {
          error:
            'Chave de envio de e-mail (Resend API Key) não configurada. Configure em Configurações > Contabilidade & E-mail ou baixe o arquivo .ZIP.',
        },
        { status: 400 }
      );
    }

    const { buffer, data } = await buildMonthlyZipBuffer(year, month, modelo);
    const mm = String(month).padStart(2, '0');
    const filename = `XMLs_${year}_${mm}.zip`;

    const resend = new Resend(prefs.resendApiKey);
    const sendRes = await resend.emails.send({
      from: prefs.senderEmail || 'onboarding@resend.dev',
      to: targetEmail,
      subject: `XMLs Fiscais - Competência ${mm}/${year}`,
      html: `
        <p>Olá${prefs.accountingName ? `, <strong>${prefs.accountingName}</strong>` : ''}!</p>
        <p>Segue em anexo o pacote <strong>${filename}</strong> com os documentos fiscais referentes ao mês <strong>${mm}/${year}</strong>.</p>
        <ul>
          <li>Total de notas no período: <strong>${data.notas.length}</strong></li>
          <li>Arquivos XML anexados: <strong>${data.xmlFiles.length}</strong></li>
        </ul>
        <p>Enviado automaticamente pelo <strong>HostPro</strong>.</p>
      `,
      attachments: [
        {
          filename,
          content: buffer,
        },
      ],
    });

    if (sendRes.error) {
      return NextResponse.json({ error: sendRes.error.message }, { status: 400 });
    }

    return NextResponse.json({
      success: true,
      email: targetEmail,
      totalNotas: data.notas.length,
      totalXmls: data.xmlFiles.length,
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao enviar XMLs por e-mail.' },
      { status: 500 }
    );
  }
}
