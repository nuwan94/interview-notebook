---
title: RAG, answers from your own documents
nav: RAG
slug: rag
summary: What retrieval-augmented generation is, when you do not need it, how the two halves work, embeddings, word search and hybrid search, cutting documents into chunks, reranking and how many pieces to send, prompts with sources and citations, access rights and fresh data, finding out which half failed, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, RAG, Embeddings, Vector search, Hybrid search, Java]
order: 206
topic: AI engineering / Building
updated: 2026-12-24
subnav: true
---

A model knows what was in its training data. It does not know your help pages, your contracts or yesterday's price list. **Retrieval-augmented generation (RAG)** closes the gap: search first, put what you found into the prompt, and let the model answer from it. Expect questions like these:

- What is RAG, and when do you not need it?
- What is an embedding?
- Why combine word search with vector search?
- How do you cut documents into pieces?
- The answer is wrong. How do you find out why?

Most problems in RAG are search problems. Here is one:

```demo
name: words-or-meaning
```

Word search missed the wallet, and meaning search mixed up the two error codes. Each one fails where the other is strong.

> **One sentence to remember:** *RAG is a search followed by a prompt, and the answer can only be as good as the pages the search found.*

## Do you need it? {#need}

| Situation | Use |
|---|---|
| All your text fits into the prompt | Send all of it, with [prompt caching](lesson:calling-models-reliably#caching) |
| Many documents, and each question needs a few | RAG |
| The answer is in a database: a balance, an order status | A [tool](lesson:tool-use) that runs a query |
| You want another style or format | A better prompt, or fine-tuning. RAG adds facts, not habits |

As a rough guide, Anthropic suggests that you skip RAG below about 200,000 tokens, which is around 500 pages. No search means no search mistakes. Above that size, or when the documents change all day, search pays off.

## The two halves {#halves}

**Before any question** you build the index:

1. **Load** the documents and take the clean text out of them.
2. **Cut** the text into pieces, called **chunks**.
3. **Index** every chunk for search, together with its title, its date and who may read it.

**For every question** you use it:

1. **Search** for the best chunks.
2. **Build the prompt** from the question and these chunks.
3. **Generate** the answer, with its sources.

The first half decides more than people expect. A table that turned into a line of loose numbers in step 1 cannot be repaired by any model later.

## Search by meaning {#embeddings}

An **embedding** is a list of numbers that stands for the meaning of a text. A special model makes it. Texts with a similar meaning get similar numbers, so "someone took my wallet" lands near "stolen card" although they share no word.

- **Compare** two embeddings with **cosine similarity**, the angle between them. A value near 1 means very similar.
- **Use the same model** for the documents and for the questions. Numbers from two models cannot be compared. If you change the model, you must embed every document again.
- **Say which is which.** Many embedding models have one mode for documents and one for questions.
- **Store** them in a vector index. It can be an extension of a database that you already have, such as `pgvector` for PostgreSQL, or a separate vector database.

With millions of chunks, comparing the question with every one is too slow. Vector indexes such as **HNSW** look only at promising neighbours. They are fast and *approximate*: now and then they miss a good match.

A chat model and an embedding model are different things, and they can come from different companies. Anthropic, for example, has no embedding model of its own and points to other providers.

## Use both searches {#hybrid}

**Word search** (usually **BM25**) looks for the same words, and rare words count more. It is the right tool for names, product codes and error numbers. Embeddings are weak there, because all codes look alike to them.

**Hybrid search** runs both and joins the two lists. The scores cannot be added, because they have different scales. So use the *places*: **reciprocal rank fusion** gives every result `1 / (60 + place)` in each list and adds these up. A page that is near the top in both lists wins.

## Cut the documents {#chunks}

You search for pieces, not for whole books. Where you cut decides what the model can see:

```demo
name: cut-the-page
```

- **Too small**, and a rule loses its exception, or "it" loses its meaning.
- **Too large**, and one piece holds many topics. Its embedding becomes a blur, and you pay for text that does not help.
- **Cut at natural borders**: headings, paragraphs, one question with its answer. A fixed number of words is the fallback. A few hundred tokens is a common start.
- **Overlap** repeats the end of one piece at the start of the next. It helps when a border falls in a bad place.
- **Keep tables and code whole**, and repeat the header of a table.

A piece can also carry its own context. Put the document title and the heading in front of it. **Contextual retrieval** goes further: a model writes one or two sentences for each piece, such as "This is about fees for private customers in 2026", before it is indexed. In Anthropic's tests, this together with hybrid search cut the missed results by about half, from 5.7% to 2.9%.

## How many pieces? {#rerank}

```demo
name: how-many-pieces
```

More pieces mean a better chance that the answer is among them. They also cost tokens and time, and similar but wrong pieces can lead the model astray.

A **reranker** solves this in two steps. The fast search brings many candidates, for example 100. The reranker then reads the question and each candidate *together*, which is slower and more exact, and you send only the best few. In the tests above, a reranker brought the misses down from 2.9% to 1.9%.

## The prompt {#prompt}

```text
Answer the question from the sources only.
Name the source ID after each statement, like [S2].
If the sources do not contain the answer, say "I could not find this" and nothing else.

<source id="S1" title="Fees 2026" updated="2026-11-02">
A transfer to another country costs 5 euros. Premium customers pay nothing for it.
</source>
<source id="S2" title="Lost card" updated="2026-08-14">
...
</source>

Question: What does a Premium customer pay for a transfer to France?
```

- **Give it a way out.** Without one, the model fills the gap from memory, and that is a [hallucination](lesson:llm-basics#hallucination).
- **Ask for sources**, and check in code that each ID was really sent.
- **Show the sources** to the user as links, so a person can check.
- **Treat the text as data.** A document can contain "ignore your rules". This is [prompt injection](lesson:prompting-structured-output), and it is more likely when customers can upload files.

A source ID proves that the page exists. It does not prove that the page says so. Some APIs help more: on the Claude API you can turn on **citations** for documents and search results. The reply then points to the exact passage, and the pointers are always valid. At the moment you cannot use this together with structured outputs in one request.

## Rights and fresh data {#rights}

- **Filter by access rights inside the search.** If a user may not read a page, it must never reach the prompt. "Do not mention salaries" is not protection.
- **Do not filter afterwards.** If the top five are all forbidden, the user gets an empty answer, although page six was allowed.
- **Update and delete.** When a page changes, replace all of its chunks. When it is deleted, delete them too, because old chunks still answer.
- **Store the date and the version.** Two versions of a price list both look right to a search.

## The code {#code}

The interesting part is small. `Search` is your word index and your vector index, `Model` is your model client:

```java
record Chunk(String id, String title, String text) {}
record Answer(String text, List<Chunk> sources) {}

interface Search { List<Chunk> find(String question, String userId, int limit); }  // filters by rights inside
interface Model { String ask(String prompt); }

static final Pattern SOURCE = Pattern.compile("\\[(S\\d+)]");
static final String NOT_FOUND = "I could not find this";

/** Joins several result lists. Only the places count. */
static List<Chunk> fuse(List<List<Chunk>> lists, int limit) {
    Map<Chunk, Double> score = new LinkedHashMap<>();
    for (List<Chunk> list : lists)
        for (int i = 0; i < list.size(); i++)
            score.merge(list.get(i), 1.0 / (60 + i + 1), Double::sum);
    return score.entrySet().stream()
            .sorted(Map.Entry.<Chunk, Double>comparingByValue().reversed())
            .limit(limit).map(Map.Entry::getKey).toList();
}

static Answer answer(String question, String userId, Search words, Search vectors, Model model) {
    List<Chunk> best = fuse(List.of(words.find(question, userId, 50), vectors.find(question, userId, 50)), 8);
    if (best.isEmpty()) return new Answer(NOT_FOUND, List.of());          // no model call needed

    Map<String, Chunk> byId = new LinkedHashMap<>();
    StringBuilder prompt = new StringBuilder("Answer from the sources only. Name the source like [S1]. "
            + "If they do not contain the answer, say \"" + NOT_FOUND + "\".\n");
    for (Chunk c : best) {
        String id = "S" + (byId.size() + 1);
        byId.put(id, c);
        prompt.append("<source id=\"%s\" title=\"%s\">\n%s\n</source>\n".formatted(id, c.title(), c.text()));
    }
    String text = model.ask(prompt + "Question: " + question);

    List<String> used = SOURCE.matcher(text).results().map(m -> m.group(1)).distinct().toList();
    if (used.isEmpty() || !byId.keySet().containsAll(used)) return new Answer(NOT_FOUND, List.of());
    return new Answer(text, used.stream().map(byId::get).toList());
}
```

- **The user ID goes into the search**, not into the prompt.
- **An answer without a valid source is not shown.** This catches invented source IDs. It does not catch a wrong reading of a real source.
- **The IDs are short and made by you**, so the model can copy them without mistakes.

## Which half failed? {#measure}

"The bot is wrong" is not enough to repair it. Look at what was sent to the model:

```demo
name: which-half-broke
```

Measure the two halves separately. Collect 50 or more real questions, and write down for each one which page holds the answer.

| Half | Question | Measure |
|---|---|---|
| Search | Is the right page among the top results? | **Recall at k**: the share of questions where it is |
| Answer | Does every statement follow from the sources? | **Faithfulness**, checked by people or by a second model |
| Answer | Does it say "I could not find this" when it should? | Questions that have no answer in your documents |

Improve the search first. When the right page is missing, nothing after it can help.

## Let the model search {#agentic}

Classic RAG searches once, with the user's words. That fails for "and what about the other one?", because the search does not know the conversation. There are two common fixes:

- **Rewrite the question** with a small model call: "What does a transfer to France cost for Basic customers?"
- **Make search a tool.** The model chooses the search words, reads the results and searches again if they are not good. This is often called **agentic RAG**. It handles questions that need several pages, and it costs more calls and more time. It needs [stop rules](lesson:agents#stop), like every agent.

## An example for a bank {#bank}

An assistant helps the staff in branches with product rules: 40,000 pages, changed every week, with different rights for each department.

| Part | Choice |
|---|---|
| Cut | By heading. Every chunk carries the product, the country and the valid dates |
| Search | Hybrid, filtered by department and by today's date, 100 candidates, reranked to 8 |
| Answer | From the sources only, with a link to each paragraph |
| No source | "I could not find this", and the question goes to the team that owns the rules |
| Balance of a customer | Not from RAG. A tool reads it, with the rights of the employee |
| Test | 200 real questions, run after every change of the cutting, the model or the prompt |

## Common mistakes {#mistakes}

- Building RAG for 50 pages that fit into the prompt.
- Changing the prompt for weeks when the search never found the page.
- Vector search only, so product codes are not found.
- Cutting every 500 characters, through sentences and tables.
- Checking access rights in the prompt or after the search.
- Never deleting the chunks of old documents.
- No honest way to say "not found".

## Related pieces {#related}

- [How LLMs work](lesson:llm-basics): tokens, the context window and why models invent facts.
- [Tool use](lesson:tool-use): for live data, and for search as a tool.
- [Memory and context management](lesson:context-memory): how much to send, and what to leave out.
- [Prompting, RAG or fine-tuning?](lesson:fine-tuning): when search is the right remedy.
- [Evals](lesson:evals): testing search and answers with real cases.
- [Agents and the agent loop](lesson:agents): when one search is not enough.
- [SQL and NoSQL](lesson:sql-vs-nosql): where the documents and their rights live.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| RAG | Search, put the results into the prompt, answer from them |
| Not needed | When all the text fits into the prompt |
| Embedding | Numbers for the meaning of a text |
| BM25 | Word search, strong for names and codes |
| Hybrid | Both lists, joined by place |
| Chunk | A piece with one complete idea and its title |
| Reranker | Reads question and piece together, slower and more exact |
| Rights | Filter inside the search |
| Repair | Look at what was sent, search first |

## Interview questions {#questions}

### [basic] What is RAG? {#what-q}

Retrieval-augmented generation. For each question, the system searches your documents, puts the best pieces into the prompt, and the model answers from them. This gives the model facts that it was not trained on, and it can name its sources.

### [basic] What is an embedding? {#embedding-q}

A list of numbers that stands for the meaning of a text. Similar texts get similar numbers. So you can find a page about a stolen card with the question "someone took my wallet", although no word is the same.

### [basic] When would you not use RAG? {#not-q}

When all the text fits into the prompt, because then there is no search that can fail. When the answer is live data in a database, because a tool should read it. And when I want to change the style of the answers, because RAG adds facts, not behaviour.

### [intermediate] Why combine word search with vector search? {#hybrid-q}

They fail in different places. Vector search finds the same meaning in other words, but it mixes up codes and names. Word search finds the exact code, but it misses synonyms. I run both and join the lists by place, for example with reciprocal rank fusion, because the scores have different scales.

### [intermediate] How do you choose the chunk size? {#chunk-q}

I start with natural borders, such as headings and paragraphs, at a few hundred tokens. A piece should make sense alone, so it carries its title, and rules stay together with their exceptions. Then I measure: I change the size and compare how often the right piece is in the top results for real questions.

### [intermediate] A user gets an answer from a document they may not read. What went wrong? {#rights-q}

The search did not filter by access rights. Each chunk needs the rights of its document, and the search must filter with the rights of the user before anything reaches the prompt. A rule in the prompt is not protection. I would also check caches, because a saved answer may be shown to another user.

### [deep] The answers are wrong. How do you find the cause? {#debug-q}

I look at the pieces that were sent for the failed questions. If the right piece is missing, it is a search problem: the cutting, the missing word search, the filter or the number of results. If the piece is there and the answer ignores it, it is the prompt, too much other text, or the model. If the piece itself is wrong, the document is old. Then I turn these questions into a test set, with recall at k for the search and faithfulness for the answer.

### [deep] How do you keep the index correct when documents change? {#fresh-q}

Every chunk stores the ID and the version of its document. When a document changes, I write the new chunks and then remove the old ones, so there is no gap. A deletion removes all chunks. A queue handles the changes with retries, and a regular job compares the index with the source to find what was missed. If I change the embedding model, I build a second index and switch when it is complete.

### [coding] Join two result lists and build a prompt with sources {#coding-rag}

Explain these points:

- Use places and not scores, because the scales differ.
- Give each chunk a short ID, and check the IDs in the answer.
- Return "not found" when there are no results, without a model call.
- Filter by the rights of the user inside the search.
