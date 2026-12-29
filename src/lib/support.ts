import { supabase } from './supabase'

export type Ticket = {
  id: string
  owner_id: string
  subject: string
  message: string
  status: 'open' | 'in_progress' | 'resolved' | 'closed'
  priority: 'low' | 'normal' | 'high'
  created_at: string
  updated_at: string
}

export type Reply = { id: string; ticket_id: string; author_id: string | null; is_admin: boolean; body: string; created_at: string }

export async function listMyTickets(userId: string) {
  const { data, error } = await supabase.from('support_tickets')
    .select('*').eq('owner_id', userId).order('updated_at', { ascending: false })
  return { data: (data ?? []) as Ticket[], error }
}

export async function listAllTickets() {
  const { data, error } = await supabase.from('support_tickets')
    .select('*').order('updated_at', { ascending: false }).limit(200)
  return { data: (data ?? []) as Ticket[], error }
}

export async function createTicket(userId: string, subject: string, message: string, priority: Ticket['priority'] = 'normal') {
  const { data, error } = await supabase.from('support_tickets')
    .insert({ owner_id: userId, subject, message, priority }).select('*').single()
  return { data: data as Ticket | null, error }
}

export async function listReplies(ticketId: string) {
  const { data, error } = await supabase.from('support_replies')
    .select('*').eq('ticket_id', ticketId).order('created_at')
  return { data: (data ?? []) as Reply[], error }
}

export async function addReply(ticketId: string, authorId: string, body: string, asAdmin: boolean) {
  const { error } = await supabase.from('support_replies').insert({ ticket_id: ticketId, author_id: authorId, body, is_admin: asAdmin })
  return { error }
}

export async function setTicketStatus(ticketId: string, status: Ticket['status']) {
  const { error } = await supabase.from('support_tickets').update({ status, updated_at: new Date().toISOString() }).eq('id', ticketId)
  return { error }
}
