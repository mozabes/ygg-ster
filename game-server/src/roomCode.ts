const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I/O -- easy to misread

export function generateRoomCode(isTaken: (code: string) => boolean): string {
  let code: string;
  do {
    code = Array.from({ length: 4 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
  } while (isTaken(code));
  return code;
}
