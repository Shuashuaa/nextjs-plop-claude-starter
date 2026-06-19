/**
 * ecv/require-testid — every element on the E2E contract surface must carry a
 * kebab-case `data-testid`.
 *
 * TARGETED scope (not "every interactive element"): enforcing on decorative
 * buttons and nav links floods false positives, so this rule fires ONLY on the
 * elements QA specs actually bind to:
 *   - form controls — native input/select/textarea and AntD Input/Select/
 *     DatePicker/… (incl. member forms like Input.Password)
 *   - the primary action of a screen — <Button type="primary"> — and any submit
 *     — <Button htmlType="submit"> / native <button type="submit">
 *
 * Deliberately NOT enforced: <Button type="link">, default <Button>, <a>, <form>
 * (the form wrapper testid is conventional, not safety-critical). Use
 * `// eslint-disable-next-line ecv/require-testid -- <reason>` for the rare
 * intentional exception.
 *
 * Format: a present testid must be kebab-case so it stays derivable from the
 * feature name (matches the stamp contract `<name>-field-<key>` etc.).
 *
 * EXCEPTION — field key segment: the schema key after `-field-` may be snake_case
 * so the testid mirrors a snake_case backend column exactly (e.g.
 * `genai-field-release_year`). This keeps testid === schema key, so the POM's
 * `field(key)` resolves directly with no key→testid translation. The relaxation is
 * scoped to that trailing segment ONLY; the rest of the id (and every non-field
 * testid like `-new-btn` / `-form-submit`) stays strict kebab.
 */

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
// `<kebab-prefix>-field-<key>` where <key> may be snake_case (mirrors a backend
// column). Prefix + `-field-` stay kebab; only the trailing key allows underscores.
const FIELD_TESTID = /^[a-z0-9]+(-[a-z0-9]+)*-field-[a-z0-9]+(_[a-z0-9]+)*$/;
const isValidTestid = (v) => KEBAB.test(v) || FIELD_TESTID.test(v);

// Form controls (host + AntD). Member forms (Input.Password) handled separately.
const INPUT_ELEMENTS = new Set([
  "input",
  "select",
  "textarea",
  "Input",
  "InputNumber",
  "Select",
  "DatePicker",
  "TimePicker",
  "RangePicker",
  "Checkbox",
  "Radio",
  "Switch",
  "TextArea",
  "AutoComplete",
  "Cascader",
  "TreeSelect",
  "Mentions",
]);

// `Input.Password`, `Input.Search`, `Input.TextArea`, `Input.OTP` → all inputs.
const INPUT_MEMBER_OBJECTS = new Set(["Input"]);

/** Resolve a JSX element's name to a string, incl. member expressions. */
function elementName(nameNode) {
  if (nameNode.type === "JSXIdentifier") return nameNode.name;
  if (
    nameNode.type === "JSXMemberExpression" &&
    nameNode.object.type === "JSXIdentifier" &&
    nameNode.property.type === "JSXIdentifier"
  ) {
    return `${nameNode.object.name}.${nameNode.property.name}`;
  }
  return null;
}

/** The static string value of a JSX attribute, or null if dynamic/absent. */
function staticAttrValue(attr) {
  if (!attr || !attr.value) return null;
  if (attr.value.type === "Literal") return String(attr.value.value);
  if (attr.value.type === "JSXExpressionContainer") {
    const expr = attr.value.expression;
    if (expr.type === "Literal") return String(expr.value);
    if (expr.type === "TemplateLiteral" && expr.expressions.length === 0) {
      return expr.quasis[0].value.cooked;
    }
  }
  return null; // dynamic — can't resolve statically
}

function findAttr(openingEl, attrName) {
  return openingEl.attributes.find(
    (a) => a.type === "JSXAttribute" && a.name?.name === attrName,
  );
}

function isInputElement(name) {
  if (INPUT_ELEMENTS.has(name)) return true;
  const dot = name?.indexOf(".");
  return dot > 0 && INPUT_MEMBER_OBJECTS.has(name.slice(0, dot));
}

function isPrimaryOrSubmitButton(name, openingEl) {
  if (name !== "Button" && name !== "button") return false;
  const htmlType = staticAttrValue(findAttr(openingEl, "htmlType"));
  const type = staticAttrValue(findAttr(openingEl, "type"));
  return htmlType === "submit" || type === "submit" || type === "primary";
}

export default {
  meta: {
    type: "problem",
    docs: {
      description:
        "Require a kebab-case data-testid on form controls and primary/submit buttons (E2E contract surface).",
    },
    messages: {
      missing:
        "<{{el}}> is on the E2E contract surface but has no data-testid. Add data-testid=\"<feature>-…\" (or `// eslint-disable-next-line ecv/require-testid -- reason` if intentional).",
      format:
        'data-testid "{{val}}" must be kebab-case (lowercase, dash-separated): ^[a-z0-9]+(-[a-z0-9]+)*$. ' +
        "Exception: the key after `-field-` may be snake_case to mirror a backend column (e.g. <feature>-field-release_year).",
    },
    schema: [],
  },

  create(context) {
    return {
      JSXOpeningElement(node) {
        const name = elementName(node.name);
        if (!name) return;
        if (!isInputElement(name) && !isPrimaryOrSubmitButton(name, node)) return;

        const testidAttr = findAttr(node, "data-testid");
        if (!testidAttr) {
          context.report({ node, messageId: "missing", data: { el: name } });
          return;
        }

        const value = staticAttrValue(testidAttr);
        if (value !== null && !isValidTestid(value)) {
          context.report({ node: testidAttr, messageId: "format", data: { val: value } });
        }
      },
    };
  },
};
