'use server';
export async function submit(previous,data){console.log('FORM_FIXTURE_RAN',data.get('label'));return {count:previous.count+1};}