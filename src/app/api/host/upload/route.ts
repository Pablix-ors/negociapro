import { NextRequest, NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';
import { ensureDataDirs, getHostConfig, saveHostConfig, UPLOADS_DIR } from '@/lib/firebird/config';
import { testFirebirdConnection } from '@/lib/firebird/client';

export async function POST(req: NextRequest) {
  try {
    ensureDataDirs();
    const formData = await req.formData();
    const file = formData.get('file') as File | null;
    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo .FDB enviado.' }, { status: 400 });
    }

    const safeName = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, '_');
    const targetPath = path.join(/*turbopackIgnore: true*/ UPLOADS_DIR, safeName || 'HOST.FDB');
    const arrayBuffer = await file.arrayBuffer();
    fs.writeFileSync(targetPath, Buffer.from(arrayBuffer));

    const current = getHostConfig();
    const nextCfg = {
      ...current,
      database: targetPath,
    };

    const test = await testFirebirdConnection(nextCfg);
    if (!test.connected) {
      return NextResponse.json(
        {
          error: `Arquivo salvo em ${targetPath}, mas o Firebird não conseguiu abrir: ${test.error}`,
          summary: test,
        },
        { status: 400 }
      );
    }

    saveHostConfig(nextCfg);
    return NextResponse.json(test);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao enviar arquivo .FDB.' },
      { status: 500 }
    );
  }
}
