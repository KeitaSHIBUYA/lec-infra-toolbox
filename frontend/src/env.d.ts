/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly PUBLIC_SSL_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
