import ts from 'typescript';

const callbacks = new Set(['onInit', 'onTick', 'onRender']);

function propertyName(property) {
  const name = property.name;
  if (!name) return undefined;
  const key = ts.isComputedPropertyName(name) ? name.expression : name;
  if (ts.isStringLiteralLike(key) || (key === name && ts.isIdentifier(key))) return key.text;
}

/** Keep readable callback source for the showcase code panel. */
export default function rawExamplesPlugin() {
  return {
    name: 'raw-examples',
    enforce: 'pre',
    transform(code, id) {
      if (!id.includes('site/examples/') || id.includes('engine-wrapper.ts') || !id.endsWith('.ts')) {
        return null;
      }

      const file = ts.createSourceFile(id, code, ts.ScriptTarget.Latest);
      const insertions = [];
      function visit(node) {
        if (ts.isObjectLiteralExpression(node)) {
          const names = new Set(node.properties.map(propertyName));
          for (const property of node.properties) {
            const name = propertyName(property);
            if (!callbacks.has(name) || names.has(name + 'Raw')) continue;

            let source;
            if (ts.isMethodDeclaration(property)) {
              source = 'function' + code.slice(property.name.end, property.end);
            } else if (ts.isPropertyAssignment(property) &&
                (ts.isArrowFunction(property.initializer) || ts.isFunctionExpression(property.initializer))) {
              source = property.initializer.getText(file);
            } else {
              continue;
            }
            names.add(name + 'Raw');
            insertions.push({ at: property.getStart(file), text: name + 'Raw: ' + JSON.stringify(source) + ', ' });
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(file);
      if (!insertions.length) return null;

      for (const { at, text } of insertions.sort((a, b) => b.at - a.at)) {
        code = code.slice(0, at) + text + code.slice(at);
      }
      return { code, map: null };
    }
  };
}
