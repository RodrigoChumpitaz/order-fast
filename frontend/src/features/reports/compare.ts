// Textos para comparar un indicador con el periodo anterior
export interface CompareText {
  vs: string;
  none: string;
  same: string;
}

export const VS_YESTERDAY: CompareText = { vs: "vs. ayer", none: "Sin datos de ayer", same: "Igual que ayer" };
export const VS_PREVIOUS: CompareText = {
  vs: "vs. periodo anterior",
  none: "Sin datos del periodo anterior",
  same: "Igual que el periodo anterior",
};
