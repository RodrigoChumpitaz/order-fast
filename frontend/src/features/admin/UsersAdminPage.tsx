import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/auth/AuthProvider";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Spinner } from "@/components/ui/Spinner";
import { apiErrorMessage } from "@/lib/api";
import { ROLE_LABEL } from "@/lib/format";
import { useToastStore } from "@/stores/toastStore";
import type { Role } from "@/types";
import { fetchUsers, updateUserRole } from "./api";

const ROLES: Role[] = ["CUSTOMER", "STAFF", "ADMIN"];

// RF03 / HU14: el administrador asigna roles desde la aplicación
export function UsersAdminPage() {
  const { profile } = useAuth();
  const queryClient = useQueryClient();
  const showToast = useToastStore((state) => state.showToast);
  const [search, setSearch] = useState("");

  const usersQuery = useQuery({ queryKey: ["users"], queryFn: fetchUsers });

  const roleMutation = useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) => updateUserRole(id, role),
    onSuccess: (user) => {
      showToast(`${user.email} ahora es ${ROLE_LABEL[user.role]}`);
      queryClient.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (error) => showToast(apiErrorMessage(error), "error"),
  });

  const term = search.trim().toLowerCase();
  const users = (usersQuery.data ?? []).filter(
    (user) => !term || user.email.toLowerCase().includes(term) || user.name.toLowerCase().includes(term),
  );

  return (
    <div className="flex flex-col gap-6">
      <h1 className="font-display text-2xl font-bold text-ink">Usuarios y roles</h1>

      <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar por correo o nombre" />

      {usersQuery.isLoading && (
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      )}

      {usersQuery.data && users.length === 0 && (
        <p className="py-12 text-center text-sm text-muted">No hay usuarios que coincidan.</p>
      )}

      {users.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-border bg-surface">
          <table className="w-full text-left text-sm">
            <thead className="bg-background text-xs uppercase text-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Correo</th>
                <th className="px-4 py-3 font-medium">Nombre</th>
                <th className="px-4 py-3 font-medium">Rol</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => {
                const isSelf = user._id === profile?._id;
                return (
                  <tr key={user._id} className="border-t border-border">
                    <td className="px-4 py-3 font-medium text-ink">{user.email}</td>
                    <td className="px-4 py-3 text-muted">{user.name || "—"}</td>
                    <td className="px-4 py-3">
                      {isSelf ? (
                        <span className="text-muted">{ROLE_LABEL[user.role]} (tú)</span>
                      ) : (
                        <Select
                          className="max-w-44"
                          value={user.role}
                          disabled={roleMutation.isPending}
                          onChange={(e) => roleMutation.mutate({ id: user._id, role: e.target.value as Role })}
                        >
                          {ROLES.map((role) => (
                            <option key={role} value={role}>
                              {ROLE_LABEL[role]}
                            </option>
                          ))}
                        </Select>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
