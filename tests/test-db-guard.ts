export function assertTestDatabase(){const raw=process.env.DATABASE_URL;if(!raw)throw Error('Set an explicit isolated test DATABASE_URL');const url=new URL(raw);if(!url.pathname.toLowerCase().includes('test'))throw Error('Refusing destructive tests against a database without test in its name');}
assertTestDatabase();
