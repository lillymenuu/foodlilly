/**
 * Coordenadas de um endereço, buscadas pelo navegador: primeiro pelo CEP (BrasilAPI),
 * depois pela rua e cidade (OpenStreetMap). Usadas só para a taxa por distância.
 */

import type { EnderecoPartes } from "./tipos";

type Coord = { lat: number; lon: number };

async function comPrazo(url: string, ms = 6000) {
  const c = new AbortController();
  const t = setTimeout(() => c.abort(), ms);
  try {
    return await fetch(url, { signal: c.signal, headers: { accept: "application/json" } });
  } finally {
    clearTimeout(t);
  }
}

const valida = (lat: number, lon: number): Coord | null =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat !== 0 || lon !== 0)
    ? { lat, lon }
    : null;

async function pelaRua(p: EnderecoPartes): Promise<Coord | null> {
  if (!p.rua.trim() || !p.cidade.trim()) return null;
  const q = new URLSearchParams({
    street: [p.numero.trim(), p.rua.trim()].filter(Boolean).join(" "),
    city: p.cidade.trim(),
    state: p.uf.trim(),
    country: "Brasil",
    format: "json",
    limit: "1",
  });
  const r = await comPrazo(`https://nominatim.openstreetmap.org/search?${q}`);
  if (!r.ok) return null;
  const [achado] = (await r.json()) as { lat: string; lon: string }[];
  return achado ? valida(+achado.lat, +achado.lon) : null;
}

async function peloCep(cep: string): Promise<Coord | null> {
  if (cep.length !== 8) return null;
  const r = await comPrazo(`https://brasilapi.com.br/api/cep/v2/${cep}`);
  if (!r.ok) return null;
  const j = (await r.json()) as { location?: { coordinates?: { latitude?: string; longitude?: string } } };
  const c = j.location?.coordinates;
  return c?.latitude && c?.longitude ? valida(+c.latitude, +c.longitude) : null;
}

/** Coordenadas do endereço (null se não achar ou sem internet). A rua vem antes: é mais exata que o CEP. */
export async function geocodificar(p: EnderecoPartes): Promise<Coord | null> {
  try {
    const rua = await pelaRua(p);
    if (rua) return rua;
  } catch {
    // tenta pelo CEP
  }
  try {
    return await peloCep(p.cep.replace(/\D/g, ""));
  } catch {
    return null;
  }
}
