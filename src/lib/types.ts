export type Profile = {
  id: string
  role: 'admin' | 'member'
  status: 'active' | 'suspended' | 'deletion_requested' | 'deleted'
  full_name: string | null
  avatar_url: string | null
  age: number | null
  height_cm: number | null
  weight_kg: number | null
  fitness_goal: string | null
  language: 'ar' | 'en'
  gender: 'male' | 'female' | null
  email: string | null
  onboarding_completed: boolean
  tour_completed: boolean
  created_at: string
  updated_at: string
}

export type Invitation = {
  id: string
  code: string
  note: string | null
  created_by: string | null
  expires_at: string
  revoked_at: string | null
  max_uses: number | null
  use_count: number
  created_at: string
}

export type AuditRow = {
  id: string
  actor_id: string | null
  actor_role: string | null
  action: string
  entity_type: string | null
  entity_id: string | null
  changed_fields: Record<string, unknown> | null
  context: Record<string, unknown> | null
  created_at: string
  result?: string | null
  section?: string | null
  description?: string | null
  ip?: string | null
  user_agent?: string | null
  correlation_id?: string | null
  profiles?: { full_name: string | null; email: string | null } | null
}
