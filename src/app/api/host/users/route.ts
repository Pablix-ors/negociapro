import { NextRequest, NextResponse } from 'next/server';
import {
  ALL_PERMISSIONS,
  getHostUsers,
  HostUser,
  PROFILE_PRESETS,
  saveHostUsers,
} from '@/lib/firebird/users';

export async function GET() {
  const users = getHostUsers();
  return NextResponse.json({
    users,
    allPermissions: ALL_PERMISSIONS,
    presets: PROFILE_PRESETS,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const users = getHostUsers();

    // Autenticação de usuário local
    if (body.action === 'login') {
      const loginInput = String(body.username || '').trim().toLowerCase();
      const passInput = String(body.password || '');
      const found = users.find(
        (u) => u.username.toLowerCase() === loginInput && u.password === passInput
      );
      if (!found) {
        return NextResponse.json({ error: 'Usuário ou senha inválidos.' }, { status: 401 });
      }
      if (!found.active) {
        return NextResponse.json({ error: 'Usuário inativo. Contate o administrador.' }, { status: 403 });
      }
      return NextResponse.json({ user: found });
    }

    const name = String(body.name || '').trim();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');
    const profile = body.profile || 'VENDEDOR';
    const permissions = Array.isArray(body.permissions) ? body.permissions : [];
    const active = body.active !== undefined ? Boolean(body.active) : true;

    if (!name || !username || (!body.id && !password)) {
      return NextResponse.json(
        { error: 'Nome, usuário/login e senha são obrigatórios.' },
        { status: 400 }
      );
    }

    if (body.id) {
      // Editar usuário existente
      const idx = users.findIndex((u) => u.id === body.id);
      if (idx === -1) {
        return NextResponse.json({ error: 'Usuário não encontrado.' }, { status: 404 });
      }
      const duplicate = users.find(
        (u) => u.id !== body.id && u.username.toLowerCase() === username.toLowerCase()
      );
      if (duplicate) {
        return NextResponse.json({ error: 'Já existe outro usuário com este login.' }, { status: 400 });
      }
      users[idx] = {
        ...users[idx],
        name,
        username,
        password: password || users[idx].password,
        profile,
        permissions,
        active,
      };
      saveHostUsers(users);
      return NextResponse.json({ user: users[idx], users });
    }

    // Criar novo usuário
    const duplicate = users.find((u) => u.username.toLowerCase() === username.toLowerCase());
    if (duplicate) {
      return NextResponse.json({ error: 'Já existe um usuário com este login.' }, { status: 400 });
    }

    const newUser: HostUser = {
      id: `usr-${Date.now()}`,
      name,
      username,
      password,
      profile,
      permissions,
      active,
      createdAt: new Date().toISOString(),
    };

    const nextUsers = [...users, newUser];
    saveHostUsers(nextUsers);
    return NextResponse.json({ user: newUser, users: nextUsers });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao gerenciar usuários.' },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ error: 'ID do usuário é obrigatório.' }, { status: 400 });
    }
    const users = getHostUsers();
    if (id === 'admin-1') {
      return NextResponse.json(
        { error: 'O administrador principal não pode ser excluído.' },
        { status: 400 }
      );
    }
    const filtered = users.filter((u) => u.id !== id);
    saveHostUsers(filtered);
    return NextResponse.json({ users: filtered });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao excluir usuário.' },
      { status: 500 }
    );
  }
}
