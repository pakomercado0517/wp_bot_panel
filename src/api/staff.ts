import { api } from '@/api/client'
import type {
  CreateStaffBody,
  StaffMember,
  UpdateStaffBody,
} from '@/api/types'

export function listStaff(): Promise<StaffMember[]> {
  return api<StaffMember[]>('/api/staff')
}

export function createStaff(body: CreateStaffBody): Promise<StaffMember> {
  return api<StaffMember>('/api/staff', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function updateStaff(
  id: string,
  body: UpdateStaffBody,
): Promise<StaffMember> {
  return api<StaffMember>(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function deleteStaff(id: string): Promise<void> {
  return api<void>(`/api/staff/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
