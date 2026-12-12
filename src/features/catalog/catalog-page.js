import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, EyeOff, Pencil, Plus, Trash2 } from "lucide-react";
import { ApiRequestError } from "@/api/client";
import { createCatalogItem, deleteCatalogItem, listCatalog, updateCatalogItem } from "@/api/catalog";
import { queryKeys } from "@/api/query-keys";
import { getValidationFieldErrors } from "@/api/types";
import { catalogFormDefaults, catalogFormSchema } from "@/features/catalog/catalog-schema";
import { cn } from "@/lib/utils";
import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
const fieldClassName = "w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface outline-none transition-colors duration-state-change ease-state-change placeholder:text-light-on-surface-variant/60 focus:border-light-primary focus:ring-1 focus:ring-light-primary aria-invalid:border-destructive aria-invalid:ring-1 aria-invalid:ring-destructive";
function formatPrice(item) {
	return `$${item.price} ${item.currency}`;
}
function filterCatalog(items, filter) {
	if (filter === "available") {
		return items.filter((item) => item.isAvailable);
	}
	if (filter === "hidden") {
		return items.filter((item) => !item.isAvailable);
	}
	return items;
}
function AvailabilityBadge({ available }) {
	if (available) {
		return /* @__PURE__ */ _jsxs("span", {
			className: "inline-flex shrink-0 items-center gap-1 rounded-full bg-success-container px-2 py-0.5 text-on-success-container",
			children: [/* @__PURE__ */ _jsx(Check, {
				className: "size-3.5",
				"aria-hidden": true
			}), /* @__PURE__ */ _jsx("span", {
				className: "font-label text-label-sm whitespace-nowrap",
				children: "Disponible"
			})]
		});
	}
	return /* @__PURE__ */ _jsxs("span", {
		className: "inline-flex shrink-0 items-center gap-1 rounded-full bg-light-surface-container-high px-2 py-0.5 text-light-on-surface-variant",
		children: [/* @__PURE__ */ _jsx(EyeOff, {
			className: "size-3.5",
			"aria-hidden": true
		}), /* @__PURE__ */ _jsx("span", {
			className: "font-label text-label-sm whitespace-nowrap",
			children: "No disponible"
		})]
	});
}
function toFormValues(item) {
	return {
		name: item.name,
		description: item.description ?? "",
		price: item.price,
		currency: item.currency,
		durationMinutes: String(item.durationMinutes),
		isAvailable: item.isAvailable,
		sortOrder: String(item.sortOrder)
	};
}
function toCreateBody(values) {
	const description = values.description.trim();
	return {
		name: values.name.trim(),
		description: description.length > 0 ? description : null,
		price: values.price,
		currency: values.currency.trim(),
		durationMinutes: values.durationMinutes,
		isAvailable: values.isAvailable,
		sortOrder: values.sortOrder
	};
}
function catalogErrorMessage(error) {
	if (!(error instanceof ApiRequestError)) {
		return "No se pudo completar la operación.";
	}
	switch (error.error.code) {
		case "CATALOG_ITEM_NOT_FOUND": return "El servicio ya no existe.";
		case "CATALOG_ITEM_IN_USE": return "No se puede borrar: hay citas asociadas a este servicio.";
		case "VALIDATION_ERROR": return error.error.message || "Revisa los datos del formulario.";
		default: return error.error.message || "Ocurrió un error.";
	}
}
export function CatalogPage() {
	const queryClient = useQueryClient();
	const [editingId, setEditingId] = useState(null);
	const [isFormOpen, setIsFormOpen] = useState(false);
	const [formError, setFormError] = useState(null);
	const [listError, setListError] = useState(null);
	const [availabilityFilter, setAvailabilityFilter] = useState("all");
	const catalogQuery = useQuery({
		queryKey: queryKeys.catalog.list(),
		queryFn: listCatalog
	});
	const { register, handleSubmit, reset, setError, formState: { errors, isSubmitting } } = useForm({
		resolver: zodResolver(catalogFormSchema),
		defaultValues: catalogFormDefaults
	});
	const invalidateList = () => queryClient.invalidateQueries({ queryKey: queryKeys.catalog.list() });
	const createMutation = useMutation({
		mutationFn: createCatalogItem,
		onSuccess: async () => {
			setFormError(null);
			setIsFormOpen(false);
			setEditingId(null);
			reset(catalogFormDefaults);
			await invalidateList();
		},
		onError: (error) => {
			applyFieldErrors(error);
			setFormError(catalogErrorMessage(error));
		}
	});
	const updateMutation = useMutation({
		mutationFn: ({ id, body }) => updateCatalogItem(id, body),
		onSuccess: async () => {
			setFormError(null);
			setIsFormOpen(false);
			setEditingId(null);
			reset(catalogFormDefaults);
			await invalidateList();
		},
		onError: (error) => {
			applyFieldErrors(error);
			setFormError(catalogErrorMessage(error));
		}
	});
	const deleteMutation = useMutation({
		mutationFn: deleteCatalogItem,
		onSuccess: async () => {
			setListError(null);
			await invalidateList();
		},
		onError: (error) => {
			setListError(catalogErrorMessage(error));
		}
	});
	function applyFieldErrors(error) {
		if (!(error instanceof ApiRequestError)) return;
		const fieldErrors = getValidationFieldErrors(error.error);
		for (const [field, message] of Object.entries(fieldErrors)) {
			if (field === "name" || field === "description" || field === "price" || field === "currency" || field === "durationMinutes" || field === "isAvailable" || field === "sortOrder") {
				setError(field, { message });
			}
		}
	}
	function openCreate() {
		setEditingId(null);
		setFormError(null);
		reset(catalogFormDefaults);
		setIsFormOpen(true);
	}
	function openEdit(item) {
		setEditingId(item.id);
		setFormError(null);
		reset(toFormValues(item));
		setIsFormOpen(true);
	}
	function closeForm() {
		setIsFormOpen(false);
		setEditingId(null);
		setFormError(null);
		reset(catalogFormDefaults);
	}
	function onSubmit(values) {
		setFormError(null);
		const body = toCreateBody(values);
		if (editingId) {
			updateMutation.mutate({
				id: editingId,
				body
			});
		} else {
			createMutation.mutate(body);
		}
	}
	function handleDelete(item) {
		const confirmed = window.confirm(`¿Eliminar «${item.name}»? Esta acción no se puede deshacer.`);
		if (!confirmed) return;
		deleteMutation.mutate(item.id);
	}
	const items = catalogQuery.data ?? [];
	const availableCount = items.filter((item) => item.isAvailable).length;
	const hiddenCount = items.length - availableCount;
	const visibleItems = filterCatalog(items, availabilityFilter);
	const saving = isSubmitting || createMutation.isPending || updateMutation.isPending;
	return /* @__PURE__ */ _jsx("div", {
		className: "flex min-h-0 flex-1 flex-col overflow-hidden",
		children: /* @__PURE__ */ _jsx("main", {
			className: "min-h-0 flex-1 overflow-y-auto p-gutter-md md:p-gutter-lg",
			children: /* @__PURE__ */ _jsxs("div", {
				className: "mx-auto flex max-w-3xl flex-col gap-gutter-md md:gap-gutter-lg",
				children: [
					/* @__PURE__ */ _jsxs("div", {
						className: "flex items-center justify-between gap-gutter-sm md:flex-wrap md:gap-gutter-md md:border-b md:border-light-outline-variant md:pb-gutter-md",
						children: [/* @__PURE__ */ _jsxs("div", {
							className: "flex min-w-0 flex-col gap-gutter-xs",
							children: [/* @__PURE__ */ _jsx("h1", {
								className: "font-headline text-headline-sm text-light-on-surface md:text-headline-md",
								children: "Servicios"
							}), /* @__PURE__ */ _jsxs("p", {
								className: "font-body text-body-sm text-light-on-surface-variant md:text-body-md",
								children: [/* @__PURE__ */ _jsx("span", {
									className: "md:hidden",
									children: "Catálogo de WhatsApp"
								}), /* @__PURE__ */ _jsx("span", {
									className: "hidden md:inline",
									children: "Catálogo visible en WhatsApp cuando está disponible."
								})]
							})]
						}), /* @__PURE__ */ _jsxs("button", {
							type: "button",
							onClick: openCreate,
							className: "inline-flex shrink-0 items-center justify-center gap-gutter-xs rounded bg-light-primary px-gutter-md py-gutter-sm text-light-on-primary transition-colors duration-state-change ease-state-change hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary",
							children: [/* @__PURE__ */ _jsx(Plus, {
								className: "size-[18px]",
								"aria-hidden": true
							}), /* @__PURE__ */ _jsxs("span", {
								className: "font-label text-label-md whitespace-nowrap md:text-label-lg",
								children: [/* @__PURE__ */ _jsx("span", {
									className: "md:hidden",
									children: "Nuevo"
								}), /* @__PURE__ */ _jsx("span", {
									className: "hidden md:inline",
									children: "Nuevo servicio"
								})]
							})]
						})]
					}),
					/* @__PURE__ */ _jsx("div", {
						className: "flex items-center gap-gutter-xs overflow-x-auto",
						role: "tablist",
						"aria-label": "Filtrar servicios",
						children: [
							{
								id: "all",
								label: `Todos (${items.length})`
							},
							{
								id: "available",
								label: `Disponibles (${availableCount})`
							},
							{
								id: "hidden",
								label: `Ocultos (${hiddenCount})`,
								wideLabel: `No disponibles (${hiddenCount})`
							}
						].map((item) => {
							const selected = availabilityFilter === item.id;
							return /* @__PURE__ */ _jsx("button", {
								type: "button",
								role: "tab",
								"aria-selected": selected,
								onClick: () => setAvailabilityFilter(item.id),
								className: cn("rounded-full px-gutter-sm py-1 font-label text-label-md whitespace-nowrap transition-colors duration-state-change ease-state-change md:px-gutter-md md:py-1.5", selected ? "bg-light-secondary-container text-light-on-secondary-container" : "text-light-on-surface-variant hover:bg-light-surface-container-low"),
								children: "wideLabel" in item ? /* @__PURE__ */ _jsxs(_Fragment, { children: [/* @__PURE__ */ _jsx("span", {
									className: "md:hidden",
									children: item.label
								}), /* @__PURE__ */ _jsx("span", {
									className: "hidden md:inline",
									children: item.wideLabel
								})] }) : item.label
							}, item.id);
						})
					}),
					listError || catalogQuery.isError ? /* @__PURE__ */ _jsx("p", {
						className: "rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
						role: "alert",
						children: listError ?? (catalogQuery.error instanceof ApiRequestError ? catalogQuery.error.error.message : "No se pudo cargar el catálogo.")
					}) : null,
					isFormOpen ? /* @__PURE__ */ _jsxs("section", {
						className: "rounded border border-light-outline-variant bg-light-surface-container-lowest p-gutter-lg",
						"aria-labelledby": "catalog-form-heading",
						children: [/* @__PURE__ */ _jsx("h2", {
							id: "catalog-form-heading",
							className: "font-title text-title-lg text-light-on-surface",
							children: editingId ? "Editar servicio" : "Nuevo servicio"
						}), /* @__PURE__ */ _jsxs("form", {
							className: "mt-gutter-md grid gap-gutter-md sm:grid-cols-2",
							onSubmit: (event) => {
								void handleSubmit(onSubmit)(event);
							},
							children: [
								/* @__PURE__ */ _jsxs("label", {
									className: "flex flex-col gap-gutter-xs sm:col-span-2",
									children: [
										/* @__PURE__ */ _jsx("span", {
											className: "font-label text-label-md",
											children: "Nombre"
										}),
										/* @__PURE__ */ _jsx("input", {
											className: fieldClassName,
											"aria-invalid": Boolean(errors.name),
											...register("name")
										}),
										errors.name ? /* @__PURE__ */ _jsx("span", {
											className: "font-body text-body-sm text-light-error",
											children: errors.name.message
										}) : null
									]
								}),
								/* @__PURE__ */ _jsxs("label", {
									className: "flex flex-col gap-gutter-xs sm:col-span-2",
									children: [/* @__PURE__ */ _jsx("span", {
										className: "font-label text-label-md",
										children: "Descripción"
									}), /* @__PURE__ */ _jsx("textarea", {
										rows: 2,
										className: fieldClassName,
										...register("description")
									})]
								}),
								/* @__PURE__ */ _jsxs("label", {
									className: "flex flex-col gap-gutter-xs",
									children: [
										/* @__PURE__ */ _jsx("span", {
											className: "font-label text-label-md",
											children: "Precio (número)"
										}),
										/* @__PURE__ */ _jsx("input", {
											type: "number",
											step: "0.01",
											min: "0",
											inputMode: "decimal",
											className: fieldClassName,
											"aria-invalid": Boolean(errors.price),
											...register("price")
										}),
										errors.price ? /* @__PURE__ */ _jsx("span", {
											className: "font-body text-body-sm text-light-error",
											children: errors.price.message
										}) : null
									]
								}),
								/* @__PURE__ */ _jsxs("label", {
									className: "flex flex-col gap-gutter-xs",
									children: [
										/* @__PURE__ */ _jsx("span", {
											className: "font-label text-label-md",
											children: "Moneda"
										}),
										/* @__PURE__ */ _jsx("input", {
											className: fieldClassName,
											"aria-invalid": Boolean(errors.currency),
											...register("currency")
										}),
										errors.currency ? /* @__PURE__ */ _jsx("span", {
											className: "font-body text-body-sm text-light-error",
											children: errors.currency.message
										}) : null
									]
								}),
								/* @__PURE__ */ _jsxs("label", {
									className: "flex flex-col gap-gutter-xs",
									children: [
										/* @__PURE__ */ _jsx("span", {
											className: "font-label text-label-md",
											children: "Duración (minutos)"
										}),
										/* @__PURE__ */ _jsx("input", {
											type: "number",
											min: "1",
											step: "1",
											className: fieldClassName,
											"aria-invalid": Boolean(errors.durationMinutes),
											...register("durationMinutes")
										}),
										errors.durationMinutes ? /* @__PURE__ */ _jsx("span", {
											className: "font-body text-body-sm text-light-error",
											children: errors.durationMinutes.message
										}) : null
									]
								}),
								/* @__PURE__ */ _jsxs("label", {
									className: "flex flex-col gap-gutter-xs",
									children: [
										/* @__PURE__ */ _jsx("span", {
											className: "font-label text-label-md",
											children: "Orden"
										}),
										/* @__PURE__ */ _jsx("input", {
											type: "number",
											step: "1",
											className: fieldClassName,
											"aria-invalid": Boolean(errors.sortOrder),
											...register("sortOrder")
										}),
										errors.sortOrder ? /* @__PURE__ */ _jsx("span", {
											className: "font-body text-body-sm text-light-error",
											children: errors.sortOrder.message
										}) : null
									]
								}),
								/* @__PURE__ */ _jsxs("label", {
									className: "inline-flex items-center gap-gutter-sm sm:col-span-2",
									children: [/* @__PURE__ */ _jsx("input", {
										type: "checkbox",
										className: "size-4 accent-light-primary",
										...register("isAvailable")
									}), /* @__PURE__ */ _jsx("span", {
										className: "font-label text-label-md text-light-on-surface",
										children: "Disponible en WhatsApp"
									})]
								}),
								formError ? /* @__PURE__ */ _jsx("p", {
									className: "sm:col-span-2 rounded border border-light-error/30 bg-light-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container",
									role: "alert",
									children: formError
								}) : null,
								/* @__PURE__ */ _jsxs("div", {
									className: "flex gap-gutter-sm sm:col-span-2",
									children: [/* @__PURE__ */ _jsx("button", {
										type: "submit",
										disabled: saving,
										className: "inline-flex items-center rounded bg-light-primary px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-primary transition-opacity duration-state-change ease-state-change hover:opacity-90 disabled:opacity-60",
										children: saving ? "Guardando…" : editingId ? "Guardar cambios" : "Crear servicio"
									}), /* @__PURE__ */ _jsx("button", {
										type: "button",
										onClick: closeForm,
										className: "inline-flex items-center rounded border border-light-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container",
										children: "Cancelar"
									})]
								})
							]
						})]
					}) : null,
					catalogQuery.isLoading ? /* @__PURE__ */ _jsx("p", {
						className: "font-body text-body-md text-light-on-surface-variant",
						children: "Cargando catálogo…"
					}) : items.length === 0 ? /* @__PURE__ */ _jsx("p", {
						className: "font-body text-body-md text-light-on-surface-variant",
						children: "Aún no hay servicios. Crea el primero."
					}) : visibleItems.length === 0 ? /* @__PURE__ */ _jsx("p", {
						className: "font-body text-body-md text-light-on-surface-variant",
						children: "No hay servicios en este filtro."
					}) : /* @__PURE__ */ _jsx("ul", {
						className: "flex flex-col gap-gutter-sm md:gap-gutter-md",
						children: visibleItems.map((item) => /* @__PURE__ */ _jsxs("li", {
							className: cn("flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant p-gutter-md md:flex-row md:items-start md:justify-between md:gap-gutter-md", item.isAvailable ? "bg-light-surface-container-lowest" : "bg-light-surface-container-low"),
							children: [/* @__PURE__ */ _jsxs("div", {
								className: "flex min-w-0 flex-1 flex-col gap-gutter-sm md:gap-gutter-xs",
								children: [
									/* @__PURE__ */ _jsxs("div", {
										className: "flex items-start justify-between gap-gutter-sm md:justify-start",
										children: [/* @__PURE__ */ _jsxs("div", {
											className: "flex min-w-0 flex-col gap-gutter-xs md:flex-row md:flex-wrap md:items-center md:gap-gutter-sm",
											children: [
												/* @__PURE__ */ _jsx("h2", {
													className: "font-headline text-title-lg text-light-on-surface",
													children: item.name
												}),
												/* @__PURE__ */ _jsxs("span", {
													className: "font-mono text-mono-sm text-light-on-surface tabular-nums md:hidden",
													children: [
														formatPrice(item),
														" · ",
														item.durationMinutes,
														" min"
													]
												}),
												/* @__PURE__ */ _jsx("span", {
													className: "hidden md:inline-flex",
													children: /* @__PURE__ */ _jsx(AvailabilityBadge, { available: item.isAvailable })
												})
											]
										}), /* @__PURE__ */ _jsx("span", {
											className: "md:hidden",
											children: /* @__PURE__ */ _jsx(AvailabilityBadge, { available: item.isAvailable })
										})]
									}),
									item.description ? /* @__PURE__ */ _jsx("p", {
										className: "text-pretty font-body text-body-sm text-light-on-surface-variant",
										children: item.description
									}) : null,
									/* @__PURE__ */ _jsxs("div", {
										className: "hidden flex-wrap items-center gap-gutter-md pt-gutter-xs md:flex",
										children: [
											/* @__PURE__ */ _jsx("span", {
												className: "font-mono text-mono-sm text-light-on-surface tabular-nums",
												children: formatPrice(item)
											}),
											/* @__PURE__ */ _jsxs("span", {
												className: "font-mono text-mono-sm text-light-on-surface-variant tabular-nums",
												children: [item.durationMinutes, " min"]
											}),
											/* @__PURE__ */ _jsxs("span", {
												className: "font-label text-label-sm text-light-on-surface-variant",
												children: ["Posición ", item.sortOrder]
											})
										]
									})
								]
							}), /* @__PURE__ */ _jsxs("div", {
								className: cn("flex items-center justify-end gap-gutter-xs border-t border-light-outline-variant pt-gutter-xs md:shrink-0 md:border-0 md:pt-0", !item.isAvailable && "[&_button]:bg-light-surface-container-lowest"),
								children: [/* @__PURE__ */ _jsxs("button", {
									type: "button",
									onClick: () => openEdit(item),
									className: "inline-flex items-center gap-1 rounded border border-light-outline-variant px-2.5 py-1 font-label text-label-sm text-light-on-surface transition-colors duration-state-change ease-state-change hover:bg-light-surface-container-low md:px-gutter-sm md:py-1.5 md:text-label-md",
									children: [/* @__PURE__ */ _jsx(Pencil, {
										className: "size-4",
										"aria-hidden": true
									}), "Editar"]
								}), /* @__PURE__ */ _jsx("button", {
									type: "button",
									"aria-label": `Borrar ${item.name}`,
									disabled: deleteMutation.isPending,
									onClick: () => handleDelete(item),
									className: "inline-flex size-8 items-center justify-center rounded border border-light-outline-variant text-light-error transition-colors duration-state-change ease-state-change hover:bg-light-error-container/40 disabled:opacity-60",
									children: /* @__PURE__ */ _jsx(Trash2, {
										className: "size-4",
										"aria-hidden": true
									})
								})]
							})]
						}, item.id))
					})
				]
			})
		})
	});
}
