'use client';
import { useActionState } from 'react';
import { submit } from './actions';
export default function Form(){const [state, action] = useActionState(submit,{count:0});return <form action={action}><input name="label" defaultValue="test"/><button type="submit">Submit</button><output>{'Count: '+state.count}</output></form>}