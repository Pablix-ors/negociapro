import { NextRequest, NextResponse } from 'next/server';
import { getHostConfig, saveHostConfig, HostFirebirdConfig } from '@/lib/firebird/config';
import { testFirebirdConnection } from '@/lib/firebird/client';

export async function GET() {
  const summary = await testFirebirdConnection();
  return NextResponse.json(summary);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const current = getHostConfig();
    const nextCfg: HostFirebirdConfig = {
      host: body.host ?? current.host,
      port: Number(body.port ?? current.port),
      database: body.database ?? current.database,
      user: body.user ?? current.user,
      password: body.password !== undefined && body.password !== '' ? body.password : current.password,
    };

    const test = await testFirebirdConnection(nextCfg);
    if (!test.connected) {
      return NextResponse.json(
        { error: test.error || 'Não foi possível conectar ao banco Firebird informado.', summary: test },
        { status: 400 }
      );
    }

    saveHostConfig(nextCfg);
    return NextResponse.json(test);
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao salvar configuração.' },
      { status: 500 }
    );
  }
}

export async function PUT(req: NextRequest) {
  try {
    const body = await req.json();
    const current = getHostConfig();
    const testCfg: HostFirebirdConfig = {
      host: body.host ?? current.host,
      port: Number(body.port ?? current.port),
      database: body.database ?? current.database,
      user: body.user ?? current.user,
      password: body.password !== undefined && body.password !== '' ? body.password : current.password,
    };

    const test = await testFirebirdConnection(testCfg);
    return NextResponse.json(test, { status: test.connected ? 200 : 400 });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao testar conexão.' },
      { status: 500 }
    );
  }
}
