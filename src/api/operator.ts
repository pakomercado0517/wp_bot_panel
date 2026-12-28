import { api } from '@/api/client'
import type {
  BillingStatus,
  BotStatusResponse,
  BusinessSettings,
  CatalogItem,
  CreatePaymentBody,
  CreateStaffBody,
  ImportCatalogBody,
  OperatorBilling,
  Payment,
  PaymentMutationResponse,
  StaffMember,
  UpdateBotBody,
  UpdateBusinessBody,
  UpdateSubscriptionBody,
  WhatsappConnection,
} from '@/api/types'

export type RegistrationInvite = {
  inviteUrl: string
  expiresAt: string
}

export type OperatorBusinessListItem = {
  id: string
  name: string
  ownerEmail: string
  createdAt: string
  isBotActive: boolean
  billingStatus: BillingStatus
  paidUntil: string | null
}

function operatorHeaders(operatorKey: string): HeadersInit {
  return {
    'X-Operator-Key': operatorKey,
  }
}

export function createOperatorInvite(
  operatorKey: string,
): Promise<RegistrationInvite> {
  return api<RegistrationInvite>('/api/operator/invites', {
    method: 'POST',
    auth: false,
    headers: operatorHeaders(operatorKey),
  })
}

export function listOperatorBusinesses(
  operatorKey: string,
): Promise<OperatorBusinessListItem[]> {
  return api<OperatorBusinessListItem[]>('/api/operator/businesses', {
    method: 'GET',
    auth: false,
    headers: operatorHeaders(operatorKey),
  })
}

export function getOperatorBusiness(
  businessId: string,
  operatorKey: string,
): Promise<BusinessSettings> {
  return api<BusinessSettings>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}`,
    {
      method: 'GET',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function updateOperatorBusiness(
  businessId: string,
  body: UpdateBusinessBody,
  operatorKey: string,
): Promise<BusinessSettings> {
  return api<BusinessSettings>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function updateOperatorBot(
  businessId: string,
  body: UpdateBotBody,
  operatorKey: string,
): Promise<BotStatusResponse> {
  return api<BotStatusResponse>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/bot`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function listOperatorCatalog(
  businessId: string,
  operatorKey: string,
): Promise<CatalogItem[]> {
  return api<CatalogItem[]>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/catalog`,
    {
      method: 'GET',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function importOperatorCatalog(
  businessId: string,
  body: ImportCatalogBody,
  operatorKey: string,
): Promise<CatalogItem[]> {
  return api<CatalogItem[]>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/catalog/import`,
    {
      method: 'POST',
      body: JSON.stringify(body),
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function listOperatorStaff(
  businessId: string,
  operatorKey: string,
): Promise<StaffMember[]> {
  return api<StaffMember[]>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/staff`,
    {
      method: 'GET',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function createOperatorStaff(
  businessId: string,
  body: CreateStaffBody,
  operatorKey: string,
): Promise<StaffMember> {
  return api<StaffMember>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/staff`,
    {
      method: 'POST',
      body: JSON.stringify(body),
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function getOperatorWhatsapp(
  businessId: string,
  operatorKey: string,
): Promise<WhatsappConnection> {
  return api<WhatsappConnection>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/whatsapp`,
    {
      method: 'GET',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function getOperatorBilling(
  businessId: string,
  operatorKey: string,
): Promise<OperatorBilling> {
  return api<OperatorBilling>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/billing`,
    {
      method: 'GET',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function listOperatorPayments(
  businessId: string,
  operatorKey: string,
): Promise<Payment[]> {
  return api<Payment[]>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/payments`,
    {
      method: 'GET',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function createOperatorPayment(
  businessId: string,
  body: CreatePaymentBody,
  operatorKey: string,
): Promise<PaymentMutationResponse> {
  return api<PaymentMutationResponse>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/payments`,
    {
      method: 'POST',
      body: JSON.stringify(body),
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function voidOperatorPayment(
  businessId: string,
  paymentId: string,
  operatorKey: string,
): Promise<PaymentMutationResponse> {
  return api<PaymentMutationResponse>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/payments/${encodeURIComponent(paymentId)}/void`,
    {
      method: 'POST',
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function updateOperatorSubscription(
  businessId: string,
  body: UpdateSubscriptionBody,
  operatorKey: string,
): Promise<OperatorBilling> {
  return api<OperatorBilling>(
    `/api/operator/businesses/${encodeURIComponent(businessId)}/subscription`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
      auth: false,
      headers: operatorHeaders(operatorKey),
    },
  )
}

export function connectOperatorWhatsapp(
  businessId: string,
  operatorKey: string,
): Promise<WhatsappConnection> {
  return api<WhatsappConnection>('/api/operator/whatsapp/connection', {
    method: 'POST',
    body: JSON.stringify({ businessId }),
    auth: false,
    headers: operatorHeaders(operatorKey),
  })
}
