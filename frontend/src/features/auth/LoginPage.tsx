import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { MailCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { panelHome } from "@/components/layout/adminNav";
import { PrivacyLink } from "@/features/legal/PrivacyLink";

// Supabase responde en inglés; se traducen los errores que un cliente puede encontrarse
const AUTH_ERRORS: Record<string, string> = {
  invalid_credentials: "El correo o la contraseña no son correctos.",
  email_not_confirmed: "Todavía no confirmas tu correo. Abre el enlace que te enviamos (revisa también el spam).",
  user_already_exists: "Ya hay una cuenta con ese correo. Ingresa con tu contraseña.",
  email_address_invalid: "Ese correo no es válido.",
  weak_password: "La contraseña es muy corta o fácil de adivinar. Prueba con otra.",
  over_email_send_rate_limit: "Se enviaron demasiados correos seguidos. Espera unos minutos e inténtalo otra vez.",
};

export function LoginPage() {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [mode, setMode] = useState<"signIn" | "signUp">("signIn");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [confirmationSentTo, setConfirmationSentTo] = useState<string | null>(null);

  function changeMode(next: "signIn" | "signUp") {
    setMode(next);
    setErrorMessage(null);
    setConfirmationSentTo(null);
  }

  async function handleSubmit() {
    setErrorMessage(null);
    setLoading(true);
    try {
      const { data, error } =
        mode === "signIn"
          ? await supabase.auth.signInWithPassword({ email, password })
          : await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
      if (error) {
        setErrorMessage(AUTH_ERRORS[error.code ?? ""] ?? error.message);
        return;
      }
      // Cuenta creada pero sin sesión: falta que confirme su correo
      if (!data.session) {
        setPassword("");
        setConfirmationSentTo(email);
        return;
      }
      const profile = await refreshProfile();
      // El personal entra directo al panel; los clientes, a la carta
      navigate(profile?.role === "STAFF" || profile?.role === "ADMIN" ? panelHome(profile.role) : "/carta");
    } finally {
      setLoading(false);
    }
  }

  if (confirmationSentTo) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center gap-4 py-12 text-center">
        <MailCheck size={48} strokeWidth={1.5} className="text-primary" aria-hidden />
        <h1 className="font-display text-2xl font-bold text-ink">Revisa tu correo</h1>
        <p className="text-sm text-ink">
          Enviamos un enlace a <strong className="break-all">{confirmationSentTo}</strong>. Ábrelo para activar tu cuenta
          y después ingresa aquí con tu contraseña.
        </p>
        <p className="text-sm text-muted">
          ¿No te llega? Mira en spam o correo no deseado. Si ya tenías una cuenta con ese correo, ingresa directamente.
        </p>
        <Button onClick={() => changeMode("signIn")} className="w-full">
          Ir a ingresar
        </Button>
      </div>
    );
  }

  return (
    <div className="mx-auto flex max-w-sm flex-col gap-5 py-12">
      <h1 className="font-display text-2xl font-bold text-ink">
        {mode === "signIn" ? "Ingresar" : "Crear cuenta"}
      </h1>
      <div>
        <label className="mb-1 block text-sm font-medium text-ink">Correo</label>
        <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="tu@correo.com" />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium text-ink">Contraseña</label>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="••••••••"
        />
      </div>
      {mode === "signUp" && (
        <p className="text-xs text-muted">
          Guardaremos tu correo para que puedas ingresar y ver tus pedidos y puntos. <PrivacyLink />
        </p>
      )}
      {errorMessage && <p className="text-sm text-status-cancelled">{errorMessage}</p>}
      <Button onClick={handleSubmit} disabled={loading} className="w-full">
        {loading ? "Un momento..." : mode === "signIn" ? "Ingresar" : "Crear cuenta"}
      </Button>
      <button
        type="button"
        onClick={() => changeMode(mode === "signIn" ? "signUp" : "signIn")}
        className="text-sm text-muted underline"
      >
        {mode === "signIn" ? "¿No tienes cuenta? Crear una" : "¿Ya tienes cuenta? Ingresar"}
      </button>
    </div>
  );
}
