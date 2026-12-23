// The Java rules behind the OOP demos, small enough to check against javac.

/* ---------- which method runs ---------- */

// parent first; each class lists what it declares itself
export const CLASSES = [
  { name: 'Product', declares: ['price()', 'describe()', 'unit', 'label()'] },
  { name: 'PerishableProduct', declares: ['price()', 'daysLeft()', 'unit', 'label()'] },
  { name: 'FrozenProduct', declares: ['describe()', 'daysLeft()'] },
];
export const MEMBERS = { 'price()': 'method', 'describe()': 'method', 'daysLeft()': 'method', unit: 'field', 'label()': 'static method' };

const level = (name) => CLASSES.findIndex((c) => c.name === name);

/** Resolves `Declared p = new Actual(); p.member`. Returns the classes searched and the one that wins, or a compile error. */
export function dispatch(declared, actual, member) {
  if (level(actual) < level(declared)) return { error: `A ${actual} is not a ${declared}, so the assignment does not compile.`, searched: [] };
  const climb = (from) => {
    const searched = [];
    for (let i = level(from); i >= 0; i--) {
      searched.push(CLASSES[i].name);
      if (CLASSES[i].declares.includes(member)) return { searched, winner: CLASSES[i].name };
    }
    return { searched, winner: null };
  };
  if (!climb(declared).winner) return { error: `The compiler looks only at the declared type, and ${declared} has no ${member}.`, searched: [] };
  return climb(MEMBERS[member] === 'method' ? actual : declared);
}

/* ---------- which overload is chosen ---------- */

// for the argument 5 (an int), in the order the compiler tries them
export const OVERLOADS = [
  { type: 'int', how: 'exact match' },
  { type: 'long', how: 'widening: int becomes long' },
  { type: 'double', how: 'widening: int becomes double' },
  { type: 'Integer', how: 'boxing: int becomes Integer' },
  { type: 'Object', how: 'boxing, then treated as an Object' },
  { type: 'int...', how: 'varargs, the last resort' },
];

/** The overload chosen for print(5), out of the types still present. */
export const chooseOverload = (present) => OVERLOADS.find((o) => present.includes(o.type)) || null;
