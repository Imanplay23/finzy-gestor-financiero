const NUMEROS: Record<string, number> = {
  cero: 0, un: 1, uno: 1, una: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6,
  siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14,
  quince: 15, dieciseis: 16, diecisiete: 17, dieciocho: 18, diecinueve: 19,
  veinte: 20, veintiuno: 21, veintidos: 22, veintitres: 23, veinticuatro: 24,
  veinticinco: 25, veintiseis: 26, veintisiete: 27, veintiocho: 28, veintinueve: 29,
  treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80,
  noventa: 90, cien: 100, ciento: 100, doscientos: 200, trescientos: 300,
  cuatrocientos: 400, quinientos: 500, seiscientos: 600, setecientos: 700,
  ochocientos: 800, novecientos: 900,
};

export function normalizeVoiceText(text: string): string {
  return text.toLocaleLowerCase('es').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function extractVoiceAmount(text: string): number | null {
  const normalized = stripSpokenDate(normalizeVoiceText(text));
  const digits = normalized.match(/(?:\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/);
  if (digits) {
    let value = digits[0];
    if (/[.,]\d{3}(?:[.,]|$)/.test(value) && !/[.,]\d{1,2}$/.test(value)) value = value.replace(/[.,]/g, '');
    else if (value.includes(',') && value.includes('.')) {
      value = value.lastIndexOf(',') > value.lastIndexOf('.')
        ? value.replace(/\./g, '').replace(',', '.') : value.replace(/,/g, '');
    } else if (value.includes(',')) value = value.replace(',', '.');
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) return amount;
  }

  let total = 0;
  let current = 0;
  let found = false;
  for (const token of normalized.split(/\s+/)) {
    if (token === 'y' && found) continue;
    if (token === 'mil') { total += (current || 1) * 1000; current = 0; found = true; }
    else if (NUMEROS[token] !== undefined) { current += NUMEROS[token]; found = true; }
    else if (found) break;
  }
  const amount = total + current;
  return found && amount > 0 ? amount : null;
}

export function extractVoiceDate(text: string): string | null {
  const normalized = normalizeVoiceText(text);
  let year: number | undefined;
  let month: number | undefined;
  let day: number | undefined;
  const numeric = normalized.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/)
    ?? normalized.match(/\b(\d{4})-(\d{2})-(\d{2})\b/);
  if (numeric) {
    if (numeric[1].length === 4) { year = +numeric[1]; month = +numeric[2]; day = +numeric[3]; }
    else { day = +numeric[1]; month = +numeric[2]; year = numeric[3] ? +numeric[3] : undefined; }
  } else {
    const match = normalized.match(/\b(\d{1,2})\s+de\s+(enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+(\d{4}))?\b/);
    if (!match) return null;
    day = +match[1];
    month = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'].indexOf(match[2]) + 1;
    if (match[2] === 'setiembre') month = 9;
    year = match[3] ? +match[3] : undefined;
  }
  if (year !== undefined && year < 100) year += 2000;
  if (!year) {
    const today = new Date();
    year = today.getFullYear();
    if (new Date(year, month! - 1, day!).getTime() < new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime()) year++;
  }
  if (!day || !month || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

function stripSpokenDate(normalized: string): string {
  return normalized
    .replace(/\b\d{4}-\d{2}-\d{2}\b/g, ' ')
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, ' ')
    .replace(/\b(?:para\s+)?(?:vence\s+)?(?:el\s+)?\d{1,2}\s+de\s+(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?:\s+de\s+\d{4})?\b/g, ' ');
}

export function cleanVoiceName(text: string): string {
  let name = stripSpokenDate(normalizeVoiceText(text));
  name = name
    .replace(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\b/g, ' ')
    .replace(/\b(?:cero|un|uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|once|doce|trece|catorce|quince|dieciseis|diecisiete|dieciocho|diecinueve|veinte|veintiuno|veintidos|veintitres|veinticuatro|veinticinco|veintiseis|veintisiete|veintiocho|veintinueve|treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa|cien|ciento|doscientos|trescientos|cuatrocientos|quinientos|seiscientos|setecientos|ochocientos|novecientos|mil|y)\b/g, ' ')
    .replace(/\b(?:rd\$?|dop|dops|pesos?|usd|dolares?|eur|euros?|gbp|mxn|cop)\b/g, ' ')
    .replace(/^(?:para|vence|vencimiento|el|con|de)\s+/, '')
    .replace(/\s+(?:para|vence|vencimiento|el|con|de)$/, '')
    .replace(/^(?:por favor\s+)?(?:quiero\s+|anota\s+|registra\s+|crear\s+|crea\s+|agrega\s+|agregar\s+|paga\s+|pague\s+|abona\s+|abonar\s+|ahorra\s+|ahorrar\s+|transfiere\s+|transferir\s+|traspasa\s+|traspasar\s+|mueve\s+|mover\s+|recibi\s+|ingrese\s+|gaste\s+|compre\s+|pague\s+)(?:(?:una?\s+)?(?:meta|pasivo|deuda)\s+)?/, '')
    .replace(/^(?:meta|pasivo|deuda)\s+/, '')
    .replace(/\s+/g, ' ').trim();
  return name.slice(0, 60);
}
