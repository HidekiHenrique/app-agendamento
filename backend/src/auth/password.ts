import * as bcrypt from 'bcrypt';

const BCRYPT_ROUNDS = 10;

/**
 * Hash usado quando o usuário não existe: comparar contra ele leva o mesmo
 * tempo de uma senha real, então o tempo de resposta não revela se o
 * e-mail está cadastrado.
 */
const DUMMY_HASH = bcrypt.hashSync('senha-que-nunca-confere', BCRYPT_ROUNDS);

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

/** Compara a senha com o hash; sem hash, compara com um hash falso e retorna false. */
export async function verifyPassword(password: string, hash: string | null | undefined): Promise<boolean> {
  const matches = await bcrypt.compare(password, hash || DUMMY_HASH);
  return Boolean(hash) && matches;
}
