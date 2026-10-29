import { generateAccessToken, hashAccessToken, matchesAccessToken } from "./accessToken";

describe("accessToken", () => {
  it("genera tokens distintos y guarda solo el hash", () => {
    const a = generateAccessToken();
    const b = generateAccessToken();
    expect(a.token).not.toBe(b.token);
    expect(a.hash).toBe(hashAccessToken(a.token));
    expect(a.hash).not.toContain(a.token);
  });

  it("valida el token correcto y rechaza los demás", () => {
    const { token, hash } = generateAccessToken();
    expect(matchesAccessToken(token, hash)).toBe(true);
    expect(matchesAccessToken(generateAccessToken().token, hash)).toBe(false);
    expect(matchesAccessToken(undefined, hash)).toBe(false);
    expect(matchesAccessToken(token, null)).toBe(false);
  });
});
