import { NextRequest, NextResponse } from 'next/server';
import { getHostPreferences, saveHostPreferences } from '@/lib/firebird/preferences';

export async function GET() {
  const prefs = getHostPreferences();
  return NextResponse.json({
    ...prefs,
    hasResendKey: Boolean(prefs.resendApiKey),
    resendApiKey: prefs.resendApiKey ? '••••••••' : '',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const current = getHostPreferences();
    const saved = saveHostPreferences({
      accountingName: body.accountingName ?? current.accountingName,
      accountingEmail: body.accountingEmail ?? current.accountingEmail,
      xmlBaseDir: body.xmlBaseDir ?? current.xmlBaseDir,
      resendApiKey:
        body.resendApiKey && body.resendApiKey !== '••••••••'
          ? body.resendApiKey
          : current.resendApiKey,
      senderEmail: body.senderEmail ?? current.senderEmail,
      defaultDashboardDays: body.defaultDashboardDays ?? current.defaultDashboardDays,
      lowStockAlert: body.lowStockAlert ?? current.lowStockAlert,
    });

    return NextResponse.json({
      ...saved,
      hasResendKey: Boolean(saved.resendApiKey),
      resendApiKey: saved.resendApiKey ? '••••••••' : '',
    });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao salvar preferências.' },
      { status: 500 }
    );
  }
}
