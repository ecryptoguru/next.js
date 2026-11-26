import { connection } from 'next/server';
import { Suspense } from 'react';
import Form from './form';
async function Dynamic() { await connection(); return <p>Request-time content</p>; }
export default function Page() {return <main><h1>Paper form</h1><Suspense fallback={<p>Waiting</p>}><Dynamic/></Suspense><Form/></main>;}