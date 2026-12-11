// Ícones de ação (traço, estilo único) — usados nas listas compactas no lugar de botões de texto.
const props = {
  fill: "none" as const, stroke: "currentColor", strokeWidth: 2,
  viewBox: "0 0 24 24", className: "h-5 w-5", "aria-hidden": true,
};

export function IconeLapiz() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 20h9" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

export function IconeX() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 6 6 18M6 6l12 12" />
    </svg>
  );
}

export function IconeCima() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m6 15 6-6 6 6" />
    </svg>
  );
}

export function IconeBaixo() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
    </svg>
  );
}

export function IconeOlho() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

export function IconeOlhoFechado() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M6.61 6.61A13.5 13.5 0 0 0 1 12s4 8 11 8a9.74 9.74 0 0 0 5.39-1.61" />
      <path strokeLinecap="round" d="m2 2 20 20" />
    </svg>
  );
}

export function IconeCheck() {
  return (
    <svg {...props}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20 6 9 17l-5-5" />
    </svg>
  );
}
