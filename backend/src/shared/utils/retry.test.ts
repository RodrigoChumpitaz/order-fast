import { withRetry } from "./retry";

describe("withRetry", () => {
  it("devuelve el resultado cuando un intento posterior tiene éxito", async () => {
    const task = jest.fn().mockRejectedValueOnce(new Error("caído")).mockResolvedValueOnce("ok");
    await expect(withRetry(task, 3, 1)).resolves.toBe("ok");
    expect(task).toHaveBeenCalledTimes(2);
  });

  it("relanza el último error al agotar los intentos", async () => {
    const task = jest.fn().mockRejectedValue(new Error("caído"));
    await expect(withRetry(task, 3, 1)).rejects.toThrow("caído");
    expect(task).toHaveBeenCalledTimes(3);
  });
});
