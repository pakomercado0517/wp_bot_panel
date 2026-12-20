import { api } from '@/api/client'
import type {
  CatalogItem,
  CreateCatalogItemBody,
  ImportCatalogBody,
  UpdateCatalogItemBody,
} from '@/api/types'

export function listCatalog(): Promise<CatalogItem[]> {
  return api<CatalogItem[]>('/api/catalog')
}

export function getCatalogItem(id: string): Promise<CatalogItem> {
  return api<CatalogItem>(`/api/catalog/${encodeURIComponent(id)}`)
}

export function createCatalogItem(
  body: CreateCatalogItemBody,
): Promise<CatalogItem> {
  return api<CatalogItem>('/api/catalog', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function importCatalog(
  body: ImportCatalogBody,
): Promise<CatalogItem[]> {
  return api<CatalogItem[]>('/api/catalog/import', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}

export function updateCatalogItem(
  id: string,
  body: UpdateCatalogItemBody,
): Promise<CatalogItem> {
  return api<CatalogItem>(`/api/catalog/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  })
}

export function deleteCatalogItem(id: string): Promise<void> {
  return api<void>(`/api/catalog/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
}
