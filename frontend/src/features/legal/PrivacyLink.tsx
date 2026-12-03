import { Link } from "react-router-dom";

// Se abre aparte para no perder lo que la persona ya escribió en el formulario
export function PrivacyLink() {
  return (
    <Link to="/privacidad" target="_blank" className="font-medium text-primary hover:underline">
      Aviso de privacidad
    </Link>
  );
}
