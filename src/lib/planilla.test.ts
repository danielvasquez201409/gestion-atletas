import { describe, expect, it } from "vitest";
import { MOTIVOS_PLANILLA, scriptPlanilla } from "./planilla";

describe("scriptPlanilla", () => {
  const script = scriptPlanilla({ url: "https://x.supabase.co/", claveSupabase: "sb_publishable_abc", clave: "secreta-123" });

  it("es JavaScript válido", () => {
    expect(() => new Function(script)).not.toThrow();
  });

  it("lleva la dirección sin barra final, la clave pública y la clave de la planilla", () => {
    expect(script).toContain('"url": "https://x.supabase.co"');
    expect(script).toContain('"claveSupabase": "sb_publishable_abc"');
    expect(script).toContain('"clave": "secreta-123"');
  });

  it("explica cada motivo que puede devolver la base", () => {
    for (const motivo of ["clave", "campo", "valor", "sin_atleta", "varios_atletas", "sin_semana"]) {
      expect(MOTIVOS_PLANILLA[motivo]).toBeTruthy();
    }
  });

  it("escapa comillas de los datos", () => {
    const s = scriptPlanilla({ url: "u", claveSupabase: 'a"b', clave: "c" });
    expect(() => new Function(s)).not.toThrow();
  });
});
