import { UserModel, type Role, type UserDoc } from "./user.model";
import { BusinessRuleError, NotFoundError } from "../../shared/errors/AppError";

export async function listUsers() {
  return UserModel.find().sort({ createdAt: -1 });
}

export async function getUserById(id: string) {
  const user = await UserModel.findById(id);
  if (!user) throw new NotFoundError("Usuario no encontrado.");
  return user;
}

export async function updateUserRole(id: string, role: Role, actorId: string) {
  // Evita que el único administrador se quite el acceso por error
  if (id === actorId) throw new BusinessRuleError("No puedes cambiar tu propio rol.");
  const user = await getUserById(id);
  user.role = role;
  await user.save();
  return user;
}

export async function updateMe(user: UserDoc, input: { name?: string; phone?: string }) {
  if (input.name !== undefined) user.name = input.name;
  if (input.phone !== undefined) user.phone = input.phone;
  await user.save();
  return user;
}
