'use server';
import {cancelSubscription} from '../actions';import {revalidatePath} from 'next/cache';
export async function cancelSubscriptionForm(form:FormData){const id=form.get('id');if(typeof id!=='string')throw Error('Invalid subscription');const result=await cancelSubscription(id);if(!result.ok)throw Error(result.error);revalidatePath('/dashboard/subscriptions');}
