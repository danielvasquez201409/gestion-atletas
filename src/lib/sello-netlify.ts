/**
 * En el plan gratuito, Netlify pone un sello "Powered by Netlify" fijo abajo a la derecha
 * (unos 63 px de alto). Solo existe en la versión publicada: netlify.toml define la variable.
 * Con el sello, la barra inferior del celular deja un espacio debajo para no quedar tapada.
 */
export const HAY_SELLO_NETLIFY = process.env.NEXT_PUBLIC_SELLO_NETLIFY === "1";
