---
title: Prompting, RAG or fine-tuning?
nav: Prompt, RAG or tuning
slug: fine-tuning
summary: How to choose between a better prompt, search, tools and training a model, what fine-tuning changes and what it does not, how it works in short (LoRA, distillation), preparing examples, overfitting, the real cost of an own model, what providers offer today, a Java example, a bank example, and interview questions.
tags: [AI engineering, LLM, Fine-tuning, RAG, LoRA, Distillation, Training data, Java]
order: 215
topic: AI engineering / Safety and production
updated: 2026-12-24
subnav: true
---

A model does not do what you want. You can explain the task better (**prompting**), give it the facts (**RAG**), let it act (**tools**), or change the model itself with examples (**fine-tuning**). The last one sounds most powerful, and it is rarely the first thing to try. Expect questions like these:

- When do you fine-tune, and when do you use RAG?
- Can you teach a model your company's documents by training?
- How many examples do you need?
- What does an own model really cost?
- What is LoRA?

```demo
name: which-remedy
```

> **One sentence to remember:** *Prompts explain, search brings facts, tools act, and training builds habits.*

## Find the cause first {#cause}

Read 30 bad answers and ask why each one is bad:

| Cause | Sign | Remedy |
|---|---|---|
| The model did not **understand** the task | A colleague would also ask questions about your prompt | [Better prompt](lesson:prompting-structured-output), examples |
| It does not **know** a fact | It invents, or its knowledge is old | [RAG](lesson:rag) |
| It needs **live data** or must do something | Balance, booking, status | [Tools](lesson:tool-use) |
| It is not **capable** enough | A larger model gets it right with the same prompt | The larger model, more effort |
| It can do it, but not **reliably in your way**, or not cheaply enough | A long prompt with 40 examples nearly works | Fine-tuning |

The remedies can be combined. A fine-tuned model can use RAG and tools, and it still needs a prompt.

## The order {#order}

1. **An [eval](lesson:evals).** Without it, you cannot know if anything helps.
2. **A better prompt**, with 3 to 20 good examples in it. The [prompt cache](lesson:ai-cost-latency#caching) makes long prompts cheap.
3. **Search and tools**, if facts or actions are missing.
4. **Another model** or more effort. New models appear every few months and often solve the problem for free.
5. **Fine-tuning**, if a stable and frequent task is still not good, fast or cheap enough.

A prompt changes in minutes, and a trained model in weeks. So stay on the fast steps as long as they bring progress.

## What training changes {#changes}

**Fine-tuning** continues the training of a finished model with your own examples: input and wanted answer. The numbers inside the model (its **weights**) change a little.

| Good at | Bad at |
|---|---|
| A fixed form, tone or way of writing | New facts |
| Many small rules that are hard to put into words | Facts that change |
| Classification with special categories | Rights: everybody can get out what was trained in |
| Letting a small model do one task of a large one | Showing a source |
| Shorter prompts, so it is faster and cheaper | Deleting one person's data later |

"We train it with our documents, and then it knows them" is the most common wrong idea. Studies show that models take up new facts from fine-tuning slowly, and that learning them makes the model **invent more** in general (Gekhman and others, 2024). It learns the habit of stating things that it did not know.

So: **facts go into the prompt, habits go into the training.**

## How it works, in short {#how}

- **Full fine-tuning** changes all weights. It needs much memory and gives you a complete new model.
- **LoRA** keeps the old weights and trains a small addition beside them. The original paper reports about 10,000 times fewer numbers to train for a very large model, with similar quality. The addition is a small file, so one base model can serve many tasks. For most teams that train open models, this is the normal way.
- **Distillation:** a large model writes the answers, and a small model learns from them. It is a good way to get a cheap model for one task. Check the licence: many providers forbid using their answers to train a competing model.
- **Training with preferences or rewards:** the model learns from "this answer is better than that one", or from an automatic score. Powerful, and harder to do well.

## The examples decide {#data}

The model copies what it sees, also the mistakes:

```demo
name: you-get-what-you-show
```

- **Quality before quantity.** In the LIMA study, 1,000 carefully chosen examples were enough to teach a large model a good style of answering. Start with 50 to 100 very good ones. If they do not help at all, 5,000 will rarely save the idea.
- **Same form as in production.** Use the same system prompt and the same structure.
- **Show difficult cases**, and also "I cannot see that" and "no".
- **Keep a part for testing**, and make sure that nothing from it is in the training. Two mails of the same customer belong to the same side.
- **Remove personal data.** What is trained in can come out again, and you cannot delete it from the weights.

## Learning by heart {#overfitting}

More training is not always better:

```demo
name: by-heart
```

This is called **overfitting**. The error on the training examples falls and falls, and the results on new cases get worse. So watch the error on examples that the model has *not* seen, and stop when it rises. More and more varied examples help as well.

A related problem is **forgetting**. A model that was trained hard on one task can get worse at others, also at refusing dangerous requests. Test the general abilities and the [safety cases](lesson:ai-security#testing) again.

## What it really costs {#cost}

```demo
name: does-it-pay
```

The training run is often the cheapest part. You also pay for:

- **people** who collect, clean and check examples,
- **evals** and repeated attempts,
- **hosting**, if the model runs only for you, also at night,
- **doing it again.** The base model gets old, or the provider [switches it off](lesson:prompt-releases#models). Then the examples and evals are your real treasure, because the trained model is gone.

## What you can get today {#offers}

This changes quickly. In December 2026:

- **Claude API:** no fine-tuning offered. On Amazon Bedrock, the list of models for it has one older Claude model, Claude 3 Haiku.
- **OpenAI:** closed its self-service fine-tuning for new jobs on 15 December 2026. Models that were trained before work until their base model is switched off.
- **Amazon Bedrock:** fine-tuning for some models, among them Amazon Nova and Llama.
- **Open models**, such as Llama, that you train and run yourself or with a hosting service. The most freedom, and the most work.

It says something that a large provider closes this service. For most tasks, better models and longer prompts have replaced small trainings. For very frequent and narrow tasks, it is still a strong tool.

## The code {#code}

The model is trained by a service or a library. Your part is clean data. This prepares examples: it removes duplicates and bad ones, and splits by customer:

```java
record Example(String customer, String input, String answer) {}
record Split(List<Example> train, List<Example> test, Map<String, Integer> removed) {}

/** rules: a name and a test for answers that the model must not learn. */
static Split prepare(List<Example> all, Map<String, Predicate<String>> rules, int testPercent) {
    Map<String, Integer> removed = new TreeMap<>();
    Set<String> seen = new HashSet<>();
    List<Example> train = new ArrayList<>(), test = new ArrayList<>();

    for (Example e : all) {
        String reason = null;
        if (e.input().isBlank() || e.answer().isBlank()) reason = "empty";
        for (var rule : rules.entrySet())
            if (reason == null && rule.getValue().test(e.answer())) reason = rule.getKey();
        String same = e.input().strip().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        if (reason == null && !seen.add(same)) reason = "duplicate";

        if (reason != null) removed.merge(reason, 1, Integer::sum);
        else if (bucket(e.customer()) < testPercent) test.add(e);
        else train.add(e);
    }
    return new Split(train, test, removed);
}

/** Always the same number from 0 to 99 for one customer, so nobody is on both sides. */
static int bucket(String customer) {
    CRC32 crc = new CRC32();
    crc.update(("split-1:" + customer).getBytes(StandardCharsets.UTF_8));
    return (int) (crc.getValue() % 100);
}
```

- **Split by customer, not by line.** Otherwise nearly the same text is in both parts, and the test looks too good.
- **The split is stable.** With new data next month, a customer stays on the same side.
- **`removed` is a report.** If a rule removes 60 % of the examples, look at the source and not at the rule.
- **Rules find only what you thought of.** Read 100 examples yourself before every training.

## An example for a bank {#bank}

| Wish | Decision |
|---|---|
| "It should know our products" | RAG. Products and fees change every month |
| "It should write like our bank" | Prompt with a style guide and 8 examples. The eval says 93 %, good enough |
| "It should check payments for fraud" | Not a language model at all. A classic model for tables is faster, cheaper and can be explained |
| "Give each of 2 million payments a day one of 300 categories" | First the large model as a test: 96 %. Then a small open model, trained with 30,000 checked examples: 95 %, at a tenth of the price |
| "Train it with all customer mails" | No. Personal data would stay in the weights |

Only one wish out of five became a training. For this one, the bank keeps the examples, the eval and the training script, and plans a new training each year.

## Common mistakes {#mistakes}

- Training to add facts.
- Starting with training, before the prompt and an eval exist.
- 10,000 examples that nobody has read.
- Looking only at the error on the training examples.
- The same customer in training and test.
- Forgetting hosting, repeats and the end of the base model.
- Not testing safety again after the training.
- Personal data in the examples.

## Related pieces {#related}

- [Prompting and structured output](lesson:prompting-structured-output): the first remedy.
- [RAG](lesson:rag): facts from your own documents.
- [Evals](lesson:evals): the only way to know what helped.
- [Cost and latency engineering](lesson:ai-cost-latency): cheaper without an own model.

## Cheat sheet {#cheatsheet}

| Idea | In one line |
|---|---|
| Prompt | Explains the task, changes in minutes |
| RAG | Brings facts, with a source and with rights |
| Tool | Live data and actions |
| Fine-tuning | Habits, form, narrow frequent tasks |
| Facts | Never by training |
| LoRA | A small trained addition, the old weights stay |
| Distillation | A small model learns from a large one |
| Overfitting | Good at known examples, bad at new ones |
| Examples | 50 excellent ones first |
| Real cost | People, hosting and doing it again |

## Interview questions {#questions}

### [basic] What is fine-tuning? {#what-q}

Continuing the training of a finished model with your own examples, so its weights change a little. It learns a form or a habit, such as your categories or your style. It is different from a prompt, which changes nothing inside the model.

### [basic] RAG or fine-tuning for company documents? {#rag-q}

RAG. Facts change, need a source and depend on the user's rights. In trained weights, I cannot update, cite or delete them. Fine-tuning can be added if the *way* of answering is still not right.

### [basic] What do you try before fine-tuning? {#before-q}

An eval first, then a better prompt with examples, then search or tools if something is missing, then a better model. Fine-tuning comes last, because it takes weeks and ties me to one base model.

### [intermediate] When is fine-tuning the right choice? {#when-q}

When the task is narrow, stable and frequent, good examples exist, and a good prompt is not reliable, fast or cheap enough. A typical case is millions of classifications a day, where a small trained model replaces a large one. The savings must pay for people, hosting and repeated trainings.

### [intermediate] What is overfitting, and how do you notice it? {#overfit-q}

The model learns its examples by heart, with all their noise. The error on the training data falls, but new cases get worse. I notice it with examples that are kept apart, and I stop when their error rises. More varied data and fewer rounds help.

### [intermediate] What is LoRA? {#lora-q}

A way to train with little memory. The original weights stay fixed, and small extra matrices are trained beside them. The result is a small file for each task, and the quality is often close to full training. One base model can serve many such files.

### [deep] A team wants to fine-tune because the assistant invents facts. What do you say? {#invent-q}

That it would probably make things worse. If I train a model to state facts it did not know, it learns to state things without knowing. I would look at where it invents. If the facts are missing in the prompt, search or a tool brings them. If they are there and it ignores them, the prompt or the model is the problem. I add the rule and examples for "I do not know", and measure how many claims are supported by the source. Training could later teach the form of a good answer with sources, but not the facts.

### [deep] How do you replace a large model with a small one for a frequent task? {#distill-q}

First, I prove that the large model solves the task, with an eval. Then I collect real inputs, let the large model answer, and have people check a part and all doubtful cases, if the licence allows this use. I train the small model, with a test set split by customer. I compare quality for each group, cost and time, and also how sure the model is. Unsure cases still go to the large model. After the release I watch for new kinds of inputs, because a narrow model handles them badly. The examples and the script are kept for the next base model.

### [coding] Prepare training data {#coding-data}

Explain these points:

- Remove empty, bad and duplicate examples, and count why.
- Split by customer with a hash, so nobody is on both sides.
- The split stays the same when new data arrives.
- Rules do not replace reading.
- The same examples are the start of the eval.
