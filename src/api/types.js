export function isValidationErrorDetails(value) {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    const record = value;
    if ('formErrors' in record &&
        record.formErrors !== undefined &&
        !Array.isArray(record.formErrors)) {
        return false;
    }
    if ('fieldErrors' in record &&
        record.fieldErrors !== undefined &&
        (typeof record.fieldErrors !== 'object' || record.fieldErrors === null)) {
        return false;
    }
    return true;
}
export function isApiError(value) {
    if (typeof value !== 'object' || value === null) {
        return false;
    }
    const record = value;
    if (typeof record.code !== 'string' || typeof record.message !== 'string') {
        return false;
    }
    if ('details' in record &&
        record.details !== undefined &&
        !isValidationErrorDetails(record.details)) {
        return false;
    }
    return true;
}
export function getValidationFieldErrors(error) {
    if (error.code !== 'VALIDATION_ERROR' || !error.details?.fieldErrors) {
        return {};
    }
    const result = {};
    for (const [field, messages] of Object.entries(error.details.fieldErrors)) {
        const first = messages?.[0];
        if (first) {
            result[field] = first;
        }
    }
    return result;
}
export function isHandoffStatus(value) {
    return (value === 'BOT_HANDLING' ||
        value === 'HUMAN_HANDLING' ||
        value === 'RESOLVED');
}
export function isMessageAuthor(value) {
    return value === 'CUSTOMER' || value === 'BOT' || value === 'HUMAN';
}
