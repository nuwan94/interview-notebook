// The same small program in the style of several Java versions. Every text compiles and prints "Ben, Cleo" and "Ben: 250".
const CLASS7 = `final class Payment {
  private final String to;
  private final int amount;
  Payment(String to, int amount) {
    this.to = to;
    this.amount = amount;
  }
  String to() { return to; }
  int amount() { return amount; }
}`;
const LOOP = `List<String> big = new ArrayList<>();
for (Payment p : all) {
  if (p.amount() > 100) big.add(p.to());
}
Collections.sort(big);`;
const stream = (type, end) => `${type} big = all.stream()
  .filter(p -> p.amount() > 100)
  .map(Payment::to)
  .sorted()
  .${end};`;
const CAST = `if (o instanceof Payment) {
  Payment p = (Payment) o;
  return p.to() + ": " + p.amount();
}
return "?";`;
export const PROGRAMS = [
  { v: 7, news: 'Every idea needs many lines.', parts: [CLASS7, LOOP, CAST], changed: [] },
  { v: 8, news: 'Streams and lambdas: say what you want, not how to loop.', parts: [CLASS7, stream('List<String>', 'collect(Collectors.toList())'), CAST], changed: [1] },
  { v: 10, news: 'var: the type of a local variable is already clear.', parts: [CLASS7, stream('var', 'collect(Collectors.toList())'), CAST], changed: [1] },
  { v: 16, news: 'Records replace the whole data class. instanceof can name the variable.', parts: ['record Payment(String to, int amount) {}', stream('var', 'toList()'), `if (o instanceof Payment p) {
  return p.to() + ": " + p.amount();
}
return "?";`], changed: [0, 1, 2] },
  { v: 21, news: 'switch can take a record apart.', parts: ['record Payment(String to, int amount) {}', stream('var', 'toList()'), `return switch (o) {
  case Payment(var to, var amount) -> to + ": " + amount;
  default -> "?";
};`], changed: [2] },
];

/** Parts of an old application. state for Java 8, 11, 17, 21, 25: 0 works, 1 warns, 2 fails. */
export const TARGETS = [8, 11, 17, 21, 25];
export const PARTS = [
  ['Lambdas and streams', [0, 0, 0, 0, 0], ''],
  ['JAXB for XML', [0, 2, 2, 2, 2], 'Add it as a library.'],
  ['Scripts with Nashorn', [0, 1, 2, 2, 2], 'Use GraalJS.'],
  ['The flag for the CMS collector', [0, 1, 2, 2, 2], 'Delete the flag.'],
  ['A library that opens private JDK fields', [0, 1, 2, 2, 2], 'Update the library.'],
  ['A Security Manager', [0, 0, 1, 2, 2], 'Use a container instead.'],
];
