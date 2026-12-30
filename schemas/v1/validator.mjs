const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ISO_DATETIME_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
const PII_PATTERNS = [
  /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i,
  /\b(?:\+?\d{1,3}[-.\s]?)?(?:\(?\d{3}\)?[-.\s]?)?\d{3}[-.\s]\d{4}\b/,
  /\b\d{1,5}\s+[A-Za-z0-9.\s]{2,30}\s+(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Ln|Lane|Dr|Drive|Way|Ct|Court)\b/i
];

export function containsPii(text) {
  if (typeof text !== "string") return false;
  return PII_PATTERNS.some((re) => re.test(text));
}

export function isSafeCourierUri(uri, expectedOrigin = null) {
  if (typeof uri !== "string") return false;
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    return false;
  }
  const isLoopbackHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.hostname === "[::1]" || parsed.hostname === "::1");
  if (parsed.protocol !== "https:" && !isLoopbackHttp) return false;
  if (expectedOrigin && parsed.origin !== expectedOrigin) return false;
  return true;
}

function checkFormat(format, value, pathStr, errors) {
  if (typeof value !== "string") return;
  if (format === "uuid") {
    if (!UUID_RE.test(value)) errors.push(`${pathStr}: invalid uuid`);
  } else if (format === "date-time") {
    if (!ISO_DATETIME_RE.test(value) || Number.isNaN(Date.parse(value))) {
      errors.push(`${pathStr}: invalid date-time`);
    }
  } else if (format === "uri") {
    if (!isSafeCourierUri(value)) {
      errors.push(`${pathStr}: invalid or unsafe uri`);
    }
  }
}

export function validateAgainstSchema(schema, value, pathStr = "$") {
  const errors = [];
  validateNode(schema, value, pathStr, errors);
  return { valid: errors.length === 0, errors };
}

function validateNode(schema, value, pathStr, errors) {
  if (schema.const !== undefined) {
    if (value !== schema.const) {
      errors.push(`${pathStr}: must equal ${JSON.stringify(schema.const)}`);
    }
    return;
  }

  if (schema.enum !== undefined) {
    if (!schema.enum.includes(value)) {
      errors.push(`${pathStr}: must be one of ${JSON.stringify(schema.enum)}`);
    }
  }

  if (schema.type === "object") {
    if (value === null || typeof value !== "object" || Array.isArray(value)) {
      errors.push(`${pathStr}: expected object`);
      return;
    }
    const props = schema.properties || {};
    if (Array.isArray(schema.required)) {
      for (const req of schema.required) {
        if (!Object.prototype.hasOwnProperty.call(value, req) || value[req] === undefined) {
          errors.push(`${pathStr}.${req}: missing required property`);
        }
      }
    }
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) {
        if (!Object.prototype.hasOwnProperty.call(props, key)) {
          errors.push(`${pathStr}.${key}: additional property not allowed`);
        }
      }
    }
    for (const [key, propSchema] of Object.entries(props)) {
      if (Object.prototype.hasOwnProperty.call(value, key) && value[key] !== undefined) {
        validateNode(propSchema, value[key], `${pathStr}.${key}`, errors);
      }
    }
    return;
  }

  if (schema.type === "array") {
    if (!Array.isArray(value)) {
      errors.push(`${pathStr}: expected array`);
      return;
    }
    if (schema.minItems !== undefined && value.length < schema.minItems) {
      errors.push(`${pathStr}: array length ${value.length} < minItems ${schema.minItems}`);
    }
    if (schema.maxItems !== undefined && value.length > schema.maxItems) {
      errors.push(`${pathStr}: array length ${value.length} > maxItems ${schema.maxItems}`);
    }
    if (schema.items) {
      for (let i = 0; i < value.length; i++) {
        validateNode(schema.items, value[i], `${pathStr}[${i}]`, errors);
      }
    }
    return;
  }

  if (schema.type === "string") {
    if (typeof value !== "string") {
      errors.push(`${pathStr}: expected string`);
      return;
    }
    if (schema.minLength !== undefined && value.length < schema.minLength) {
      errors.push(`${pathStr}: length ${value.length} < minLength ${schema.minLength}`);
    }
    if (schema.maxLength !== undefined && value.length > schema.maxLength) {
      errors.push(`${pathStr}: length ${value.length} > maxLength ${schema.maxLength}`);
    }
    if (schema.pattern !== undefined) {
      const re = new RegExp(schema.pattern);
      if (!re.test(value)) {
        errors.push(`${pathStr}: does not match pattern ${schema.pattern}`);
      }
    }
    if (schema.format !== undefined) {
      checkFormat(schema.format, value, pathStr, errors);
    }
    return;
  }

  if (schema.type === "integer") {
    if (typeof value !== "number" || !Number.isInteger(value)) {
      errors.push(`${pathStr}: expected integer`);
      return;
    }
    if (schema.minimum !== undefined && value < schema.minimum) {
      errors.push(`${pathStr}: ${value} < minimum ${schema.minimum}`);
    }
    if (schema.maximum !== undefined && value > schema.maximum) {
      errors.push(`${pathStr}: ${value} > maximum ${schema.maximum}`);
    }
  }
}

const FORBIDDEN_HOCON_KEYS = new Set(["additionalProperties", "anyOf", "oneOf", "allOf", "$ref"]);

export function validateFlatHoconParameters(paramSchema, pathStr = "$") {
  const errors = [];
  if (!paramSchema || typeof paramSchema !== "object" || Array.isArray(paramSchema)) {
    return { valid: false, errors: [`${pathStr}: expected object`] };
  }
  for (const key of Object.keys(paramSchema)) {
    if (FORBIDDEN_HOCON_KEYS.has(key)) {
      errors.push(`${pathStr}.${key}: forbidden in Neuro SAN flat HOCON parameters`);
    }
  }
  if (paramSchema.type === "object") {
    if (!paramSchema.properties || typeof paramSchema.properties !== "object") {
      errors.push(`${pathStr}: object parameter schema must define properties`);
    } else {
      for (const [k, v] of Object.entries(paramSchema.properties)) {
        const sub = validateFlatHoconParameters(v, `${pathStr}.properties.${k}`);
        errors.push(...sub.errors);
      }
    }
  } else if (paramSchema.type === "array" && paramSchema.items) {
    const sub = validateFlatHoconParameters(paramSchema.items, `${pathStr}.items`);
    errors.push(...sub.errors);
  }
  return { valid: errors.length === 0, errors };
}

