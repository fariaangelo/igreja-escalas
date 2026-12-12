// Vocal/Cantor é a exceção à quantidade da vaga: cada grupo de louvor tem
// vários vocais, então a atribuição manual não tem limite (a mesma pessoa
// continua sem poder ser escalada duas vezes na mesma função do mesmo culto).
export function ehFuncaoVocal(nomeFuncao: string): boolean {
  const normalizado = nomeFuncao
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase();
  return /\b(vocal|vocais|vocalista|vocalistas|cantor|cantora|cantores|cantoras)\b/.test(normalizado);
}
