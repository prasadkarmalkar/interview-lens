// env.d.ts
declare namespace NodeJS {
  interface ProcessEnv {
    // Client-accessible variables (prefixed)
    NEXT_PUBLIC_API_URL: string;

    // Node environment standard variables
    NODE_ENV: 'development' | 'production' | 'test';
  }
}