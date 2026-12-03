import { useEffect, type ReactNode } from "react";

// Datos del negocio que se muestran en el aviso. Lo que esté vacío no aparece:
// complétalos antes de publicar el sitio.
const BUSINESS = {
  legalName: "",
  ruc: "",
  address: "",
  contact: "", // correo o teléfono para consultas sobre datos personales
};

// Cámbiala cada vez que modifiques el texto
const LAST_UPDATED = "2 de diciembre de 2026";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-display text-lg font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}

const LIST_CLASS = "flex list-disc flex-col gap-1.5 pl-5";

export function PrivacyPage() {
  // Se llega desde el pie de página: sin esto se abriría ya desplazada hacia abajo
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const businessDetails = [
    BUSINESS.legalName,
    BUSINESS.ruc && `RUC ${BUSINESS.ruc}`,
    BUSINESS.address,
  ].filter(Boolean);

  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6 text-sm leading-relaxed text-ink">
      <header>
        <h1 className="font-display text-2xl font-bold text-ink">Aviso de privacidad</h1>
        <p className="mt-1 text-muted">Última actualización: {LAST_UPDATED}</p>
      </header>

      <p>
        Aquí te explicamos qué datos personales usa OrderFast cuando haces un pedido o creas una cuenta, para qué los usa
        y qué puedes pedir sobre ellos, según la Ley N.° 29733, Ley de Protección de Datos Personales del Perú.
      </p>

      {businessDetails.length > 0 && (
        <Section title="Quién es responsable de tus datos">
          <p>{businessDetails.join(" · ")}</p>
        </Section>
      )}

      <Section title="Qué datos usamos y para qué">
        <ul className={LIST_CLASS}>
          <li>
            <strong>Nombre y teléfono:</strong> para saber de quién es el pedido y por si el local necesita
            comunicarse contigo. El teléfono es opcional.
          </li>
          <li>
            <strong>DNI:</strong> solo si quieres completar tu nombre automáticamente. Lo enviamos a un servicio de
            consulta y no lo guardamos. También puedes escribir tu nombre a mano.
          </li>
          <li>
            <strong>Correo y contraseña:</strong> solo si creas una cuenta, para que puedas ingresar. El personal del
            local no puede ver tu contraseña.
          </li>
          <li>
            <strong>Tus pedidos:</strong> productos, mesa, notas, método de pago, estado y calificación, para atenderte y
            llevar el registro de ventas. No pedimos ni guardamos números de tarjeta.
          </li>
          <li>
            <strong>Puntos, cupones y notificaciones:</strong> si tienes una cuenta, para darte los beneficios del
            programa de fidelización.
          </li>
          <li>
            <strong>Dirección IP y registros técnicos:</strong> para detectar fallas y evitar abusos, como pedidos falsos
            en cadena.
          </li>
        </ul>
        <p>No usamos tus datos para enviarte publicidad ni los vendemos.</p>
      </Section>

      <Section title="Quién puede verlos">
        <p>
          El personal del local ve los datos de los pedidos para prepararlos y entregarlos. Los administradores también
          ven la lista de cuentas. Además, para funcionar usamos estos servicios, que pueden procesar la información
          fuera del Perú:
        </p>
        <ul className={LIST_CLASS}>
          <li>Supabase: ingreso a las cuentas y avisos en tiempo real.</li>
          <li>MongoDB: base de datos de cuentas y pedidos.</li>
          <li>Vercel: alojamiento del sitio.</li>
          <li>Decolecta: consulta del nombre a partir del DNI.</li>
          <li>Google Fonts: tipos de letra del sitio. Google recibe tu dirección IP al cargarlos.</li>
        </ul>
      </Section>

      <Section title="Qué se guarda en tu dispositivo">
        <p>
          Tu navegador guarda tu sesión, tus favoritos, el tema claro u oscuro y el acceso a los pedidos que hiciste sin
          cuenta. No usamos cookies de publicidad ni de seguimiento. Si borras los datos del navegador, también pierdes
          el acceso a esos pedidos.
        </p>
      </Section>

      <Section title="Cuánto tiempo los conservamos">
        <p>
          Conservamos tu cuenta y tus pedidos mientras sean necesarios para atenderte y llevar el registro de ventas, o
          hasta que pidas eliminarlos, salvo lo que la ley obligue a conservar.
        </p>
      </Section>

      <Section title="Qué puedes pedir">
        <p>
          Puedes pedir ver tus datos, corregirlos, eliminarlos u oponerte a que los usemos. Si tienes una cuenta, puedes
          cambiar tu nombre y teléfono en “Mi cuenta”. Para lo demás,{" "}
          {BUSINESS.contact ? (
            <>
              escríbenos a <strong>{BUSINESS.contact}</strong>.
            </>
          ) : (
            "acércate al local y pídeselo al personal."
          )}
        </p>
        <p>
          Si crees que no atendimos bien tu pedido, puedes presentar un reclamo ante la Autoridad Nacional de Protección
          de Datos Personales.
        </p>
      </Section>
    </article>
  );
}
