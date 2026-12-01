---
title: Azure ARM templates and Bicep — deployments, what-if, modules and pipelines
nav: Azure ARM and Bicep
slug: azure-templates
summary: Azure infrastructure as code with ARM templates and Bicep, how Azure Resource Manager deploys resources, the parts of an ARM template, Bicep syntax with parameters, variables, resources, modules, loops and conditions, deployment scopes, incremental and complete modes, what-if previews, secure parameters and Key Vault, template specs and the Bicep registry, deployment stacks, running it in a pipeline with workload identity federation, and how it compares with CloudFormation and Terraform, with banking examples and interview questions.
tags: [Azure, ARM, Bicep, IaC, Infrastructure as code, Deployment stacks, DevOps, Cloud, Java]
order: 98
topic: Cloud / Infrastructure as code
updated: 2026-11-30
subnav: true
---

On Azure, the built-in way to create infrastructure from code is the **ARM template**, and the friendlier way to write one is **Bicep**. Expect questions like these:

- What is an ARM template, and how is Bicep related to it?
- What is the difference between incremental and complete mode?
- What does `what-if` do?
- What is a deployment scope?
- How do you keep a secret out of a template?
- What is a module, and what is a template spec?
- What is a deployment stack?
- How is this different from CloudFormation and Terraform?

This lesson builds on [CloudFormation](lesson:cloudformation#what), [Terraform](lesson:terraform#what) and [CI/CD fundamentals](lesson:cicd-fundamentals#stages). The examples use a bank. Play the four scenes: from Bicep to a deployment, the what-if preview, modes and scopes, and the pipeline.

```demo
name: azure-templates-walk
```

> **One sentence to remember:** *You write Bicep, Azure Resource Manager deploys it, and `what-if` shows the changes before they happen.*

In more detail: Bicep compiles to an ARM template, Azure keeps the state for you, and a pipeline with a short-lived identity makes every change reviewed and repeatable.

## What ARM and Bicep are {#what}

**Azure Resource Manager (ARM)** is the service that receives every request to create, change or delete an Azure resource. The portal, the command line and the SDKs all call ARM. ARM checks the permissions, then sends the work to the right service, such as storage or networking.

An **ARM template** is a JSON file that tells ARM which resources you want. It is **declarative**: you describe the result, and ARM works out the steps. ARM creates independent resources at the same time, and in the right order when one depends on another.

**Bicep** is a language that is easier to read and write than JSON. A Bicep file **compiles to an ARM template**, and ARM only ever sees the JSON. So Bicep adds no new service. It is a better way to write the same thing.

| | ARM template (JSON) | Bicep |
| --- | --- | --- |
| Syntax | JSON, with expressions in strings such as `"[concat(...)]"` | Short, readable code, with `'${name}'` |
| Dependencies | Often written by hand with `dependsOn` | Found from references to other resources |
| Modules | Linked and nested templates, which are awkward | `module` statements, which are simple |
| Tooling | Works, but verbose | Strong editor support, a linter, types and completion |
| Result | The file that ARM runs | Compiles to the ARM JSON |

Use Bicep for new work. You still need to read ARM JSON, because exported templates, older projects and the deployment history use it.

**State.** There is no state file. ARM itself is the record of what exists in each resource group. That is similar to CloudFormation, and different from Terraform ([state](lesson:terraform#state)).

## How Azure is organised {#scopes}

Resources live in a hierarchy, and a deployment targets one level of it. That level is the **deployment scope**.

| Scope | What it is | Typical use |
| --- | --- | --- |
| **Resource group** | A container for resources that share a life cycle | Most deployments: an application, a network, a database |
| **Subscription** | A billing and access boundary that holds resource groups | Create resource groups, policies and role assignments |
| **Management group** | A group of subscriptions | Policies and roles for many subscriptions |
| **Tenant** | The top of the organisation | Management groups and tenant-wide settings |

A **resource group** is the unit you work with most. It holds resources that are created, changed and deleted together. Deleting a resource group deletes everything in it. A **region** is chosen for each resource, and the resource group has its own location for its metadata.

In Bicep, you set the scope at the top with `targetScope`. The default is `resourceGroup`. To deploy to another scope from a file, a module can set `scope:`, for example to create a resource group and then put resources in it.

```bicep
targetScope = 'subscription'

resource rg 'Microsoft.Resources/resourceGroups@2024-03-01' = {
  name: 'rg-payments-prod'
  location: 'southeastasia'
}
```

## The parts of an ARM template {#arm}

An ARM template has these top-level parts:

| Part | What it holds |
| --- | --- |
| `$schema` | Which template language and scope the file uses. |
| `contentVersion` | Your own version label, for example `1.0.0.0`. |
| `parameters` | Values you pass in at deployment. |
| `variables` | Values calculated inside the template. |
| `functions` | Your own functions. This part is rarely used. |
| `resources` | The things to create. |
| `outputs` | Values returned after the deployment. |

A resource has a **type** with an **API version**, such as `Microsoft.Storage/storageAccounts` at version `2023-01-01`. The API version fixes the shape of the properties, so a template keeps working even when the service adds features. You update the version on purpose.

```json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "environment": { "type": "string", "allowedValues": ["dev", "stage", "prod"] }
  },
  "variables": {
    "storageName": "[concat('stmts', uniqueString(resourceGroup().id))]"
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2023-01-01",
      "name": "[variables('storageName')]",
      "location": "[resourceGroup().location]",
      "sku": { "name": "Standard_GRS" },
      "kind": "StorageV2",
      "properties": {
        "minimumTlsVersion": "TLS1_2",
        "allowBlobPublicAccess": false,
        "supportsHttpsTrafficOnly": true
      }
    }
  ],
  "outputs": {
    "storageName": { "type": "string", "value": "[variables('storageName')]" }
  }
}
```

Anything inside `"[ ... ]"` is an **expression**. Common functions are `parameters()`, `variables()`, `resourceGroup()`, `subscription()`, `resourceId()`, `reference()`, `concat()`, `uniqueString()` and `if()`. A resource can repeat with `copy`, and can be skipped with `condition`.

## Bicep {#bicep}

The same storage account in Bicep is shorter and easier to read:

```bicep
@allowed(['dev', 'stage', 'prod'])
param environment string

param location string = resourceGroup().location

var storageName = 'stmts${uniqueString(resourceGroup().id)}'

resource storage 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: storageName
  location: location
  sku: { name: environment == 'prod' ? 'Standard_GRS' : 'Standard_LRS' }
  kind: 'StorageV2'
  properties: {
    minimumTlsVersion: 'TLS1_2'
    allowBlobPublicAccess: false
    supportsHttpsTrafficOnly: true
  }
}

output storageName string = storage.name
```

The key ideas:

- **`param`** takes an input, and **decorators** such as `@allowed`, `@minLength`, `@description` and `@secure()` describe it. A parameter with a default value is optional.
- **`var`** holds a calculated value.
- **`resource`** declares a resource. The first name (`storage`) is a **symbolic name** that you use inside the file. The `name:` property is the real Azure name.
- **Dependencies come from references.** When you write `storage.id` somewhere else, Bicep knows that the other resource must wait. Use `dependsOn` only when no reference exists.
- **`existing`** points to a resource that is already there, so you can read its properties or give it a child. For example `resource vault 'Microsoft.KeyVault/vaults@2023-07-01' existing = { name: 'kv-payments' }`.
- **`parent`** links a child resource, such as a blob container, to its parent.
- **Conditions** use `= if (condition) { ... }`. **Loops** use `[for item in list: { ... }]`.
- **`output`** returns a value. Do not output a secret.
- **String interpolation** uses `'${name}'`, and the ternary operator is `condition ? a : b`.

**Useful commands:**

```bash
az bicep build --file main.bicep        # compile to ARM JSON
az bicep lint --file main.bicep         # check style and common mistakes
az bicep decompile --file template.json # turn ARM JSON into Bicep, as a starting point
```

The decompiler gives a first draft. You still clean it up by hand.

## Modules and reuse {#modules}

A **module** is a Bicep file that another file calls. It has parameters and outputs, like a function. Each module call becomes a nested deployment.

```bicep
module network 'modules/network.bicep' = {
  name: 'network'
  params: {
    vnetName: 'vnet-payments-${environment}'
    addressPrefix: '10.20.0.0/16'
  }
}

module apps 'modules/app.bicep' = [for name in ['api', 'worker']: {
  name: 'app-${name}'
  params: {
    appName: name
    subnetId: network.outputs.appSubnetId     // an output of the first module
  }
}]
```

Ways to share modules:

| Way | What it is | Use it when |
| --- | --- | --- |
| **Local file** | A path such as `modules/network.bicep` | One repository. |
| **Bicep registry** | A module published to an **Azure Container Registry**, called with `br:` | Many teams reuse approved modules with versions. |
| **Azure Verified Modules** | Microsoft's published modules, available in the public registry as `br/public:avm/...` | You want a tested starting point for common resources. |
| **Template specs** | A template stored in Azure as a resource, with versions and access control | You want people to deploy a standard template without access to the source. |

Version the shared modules, and pin the version you use, as you pin a dependency ([dependency management](lesson:dependency-management#pinning)).

## Deploying: modes, what-if and parameters {#deploy}

You deploy a file to a scope with one command:

```bash
az deployment group create \
  --resource-group rg-payments-prod \
  --template-file main.bicep \
  --parameters main.bicepparam
```

For a subscription, use `az deployment sub create --location southeastasia ...`. The matching PowerShell command is `New-AzResourceGroupDeployment`.

**Deployment modes.** A resource group deployment has two modes:

| Mode | What it does | Risk |
| --- | --- | --- |
| **Incremental** (the default) | Creates or updates the resources in the template. It leaves other resources in the group alone. | Low. Resources that are not in the template stay, even if you meant to remove them. |
| **Complete** | Makes the group match the template. It **deletes** resources in the group that are not in the template. | High. A missing resource in the file means a deleted resource in Azure. |

Use incremental mode by default. Use complete mode only when the group is fully managed by the template, you have read the preview, and a resource lock or backup is in place. **Deployment stacks** (below) are the safer way to remove what you no longer declare.

**What-if.** Add `what-if` to see the effect before you deploy. It compares the template with the real resources, and changes nothing:

```bash
az deployment group what-if --resource-group rg-payments-prod --template-file main.bicep --parameters main.bicepparam
```

The preview marks each resource with a change type:

| Type | Meaning |
| --- | --- |
| `Create` | The resource does not exist, and will be created. |
| `Modify` | The resource exists, and some properties will change. |
| `Delete` | The resource will be deleted (complete mode only). |
| `NoChange` | The resource matches the template. |
| `Ignore` | The resource exists but is not in the template. It is left alone. |
| `Deploy` | The resource will be deployed, but what-if cannot tell if it changes. |

What-if is useful and not perfect. It can show noise, for example read-only properties, and it cannot predict every result. Read it as a strong hint, and let a person approve it for production. It is the same job as a change set ([change sets](lesson:cloudformation#change-sets)) or `terraform plan`.

**Parameters.** Pass values in one of these ways:

- A **`.bicepparam` file**, which starts with `using './main.bicep'` and sets each value in code. It is checked against the Bicep file.
- A **JSON parameters file**, or `--parameters name=value` on the command line.
- Keep one parameter file for each environment.

**Failures.** If a deployment fails, ARM does not roll everything back by default. Resources that were created stay. Fix the problem and deploy again, which works because deployments are **idempotent**. A deployment can also be told to redeploy the last successful deployment on failure, but this is not the automatic rollback that CloudFormation gives. Read the deployment's operations to find the first failed resource.

## Secrets and identity {#secrets}

**Do not put a secret in a template, a parameter file or an output.** Options:

- **`@secure()`** marks a parameter as secret. Azure does not log or show its value in the deployment history. It still has to come from somewhere safe.
- **Key Vault.** Read the secret from **Azure Key Vault** at deployment time. In a parameter file you can reference a secret by vault and name. In Bicep, a module parameter can receive `kv.getSecret('db-password')` from an `existing` vault. The secret passes straight from Key Vault to the deployment.
- **Avoid the secret.** Use a **managed identity** for a service, so it signs in to Azure with no password. Use **Microsoft Entra authentication** for Azure SQL instead of a SQL password where you can.
- **Access to Key Vault** uses Azure role-based access control. Give the pipeline identity only the role it needs.

**Role assignments** are resources too. Their names are GUIDs, so use `guid()` to make a stable name:

```bicep
resource reader 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  name: guid(storage.id, principalId, 'blob-reader')
  scope: storage
  properties: {
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', '2a2b9908-6ea1-4ae2-8e65-a410df84e7d1')
    principalId: principalId
    principalType: 'ServicePrincipal'
  }
}
```

That role id is the built-in **Storage Blob Data Reader** role. A managed identity gets access this way, so the application needs no key ([least privilege](lesson:aws-security#least-privilege) applies on every cloud).

## Deployment stacks and template specs {#stacks}

**Deployment stacks** add a life cycle on top of a template. A stack **remembers which resources it created**. When you remove a resource from the template, the stack can delete it, or detach it and leave it. A stack can also **deny** changes from outside, so nobody edits the managed resources by hand.

```bash
az stack group create --name payments-stack --resource-group rg-payments-prod \
  --template-file main.bicep --parameters main.bicepparam \
  --action-on-unmanage deleteResources --deny-settings-mode denyWriteAndDelete
```

- **`--action-on-unmanage`** says what happens to resources that you removed from the template: `detachAll`, `deleteResources` or `deleteAll`.
- **Deny settings** block writes and deletes to the managed resources, apart from the identities you exclude.
- Deployment stacks work at the resource group, subscription and management group scopes.

Together with **template specs** (versioned templates that people deploy without seeing the source), deployment stacks are the way to publish a controlled landing zone. Microsoft has announced the retirement of **Azure Blueprints**, and stacks and specs are the replacement.

**Resource locks** (`CanNotDelete` or `ReadOnly`) are a simple extra protection for a production resource, and they apply even if the template says to delete it. **Azure Policy** is the separate service that checks the rules, for example "storage accounts must not allow public access". It can deny a deployment that breaks a rule.

## Deployment in a pipeline {#pipeline}

A good pipeline follows the same pattern as in [Terraform](lesson:terraform#pipeline) and [CloudFormation](lesson:cloudformation#pipeline):

1. **On a pull request:** build and lint the Bicep, run a policy scan, run `validate`, and post the **what-if** output for review.
2. **After approval:** merge, then deploy to dev, then stage, then production, with an approval before production.
3. **Sign in with workload identity federation.** The pipeline gets a short-lived token from the CI system and exchanges it for access, so there is **no stored client secret**. In Azure it is a federated credential on an app registration or a managed identity, limited to one repository and branch or environment ([OIDC](lesson:aws-security#roles) works the same way on AWS).
4. **Give the identity a small role.** For example Contributor on one resource group only, not on the subscription.
5. **Check afterwards.** Run a smoke test, and a scheduled what-if to find drift.

```yaml
# GitHub Actions: sign in with OIDC, preview, then deploy
permissions: { id-token: write, contents: read }
steps:
  - uses: actions/checkout@v4
  - uses: azure/login@v2
    with:
      client-id: ${{ vars.AZURE_CLIENT_ID }}
      tenant-id: ${{ vars.AZURE_TENANT_ID }}
      subscription-id: ${{ vars.AZURE_SUBSCRIPTION_ID }}
  - run: az bicep lint --file main.bicep
  - run: |
      az deployment group what-if --resource-group rg-payments-prod \
        --template-file main.bicep --parameters prod.bicepparam
  - run: |
      az deployment group create --resource-group rg-payments-prod \
        --template-file main.bicep --parameters prod.bicepparam
```

In a real pipeline the last step runs in a separate job that waits for a reviewer, using a protected environment.

## Azure, AWS and Terraform side by side {#compare}

| Question | Bicep and ARM | CloudFormation | Terraform |
| --- | --- | --- | --- |
| Cloud | Azure only | AWS only | Many clouds |
| State | ARM keeps it | AWS keeps it | A state file you store |
| Preview | `what-if` | Change set | `plan` |
| Unit of deployment | A deployment to a scope | A stack | A configuration with its state |
| Removing what you dropped | Not in incremental mode. Use complete mode or a deployment stack. | The stack deletes it | Plan shows a destroy |
| Rollback | Not automatic | Automatic | None. Apply the old code again. |
| Reuse | Modules, registry, template specs | Nested stacks, StackSets | Modules and a registry |
| Language | Bicep (and JSON) | YAML or JSON (and CDK) | HCL |
| Drift | Run what-if. Stacks can deny edits. | Drift detection | `plan` shows it |

Terraform can also manage Azure through its `azurerm` and `azapi` providers. The choice follows the same rules as before ([choose](lesson:terraform#choose-q)): Bicep for an Azure-only team that wants first-day support for new services and no state file, Terraform for several clouds or an existing Terraform practice.

## For a Java developer {#java}

- **The application does not need Bicep.** It needs the **values** that Bicep creates: a storage account name, a Key Vault URI, a connection endpoint. Pass them as app settings, and let the application read secrets from Key Vault with a managed identity ([Spring configuration](lesson:spring-boot#config)).
- **Passwordless connections.** The Azure SDK for Java and Spring Cloud Azure use `DefaultAzureCredential`. It picks up the managed identity in Azure and your developer sign-in on a laptop, like the credentials chain on AWS ([credentials](lesson:aws-security#identity)).
- **Where Java fits.** Java teams usually write Bicep or Terraform for the platform. The Azure SDK has a resource management library that can deploy templates from code, which suits platform tools.
- **Outputs matter.** Have the template output endpoint names, and let the pipeline write them to the app configuration.

## An example for a bank {#bank}

- **Landing zone.** Management groups hold policy and role assignments. Subscriptions are separate for production, non-production and shared services. Deployment stacks apply the baseline.
- **Policy as a guardrail.** Azure Policy denies public storage, unapproved regions, and resources without tags and encryption, before the deployment finishes.
- **Private by default.** Storage, Key Vault and databases use private endpoints, and public network access is off.
- **Change control.** A what-if output is attached to every change request. Only the pipeline identity can change production, and a person who writes the change cannot approve it.
- **Secrets.** Key Vault holds the secrets, services use managed identities, and the pipeline uses workload identity federation with no stored secret.
- **Protection.** Resource locks on databases and vaults, soft delete and purge protection on Key Vault, and a deployment stack that denies manual edits.
- **Evidence.** The deployment history, the activity log and the pipeline logs show who changed what.

## Common mistakes {#mistakes}

- **Complete mode on a shared group.** It deletes resources that the template does not mention.
- **Skipping what-if.** A small property change can force a replacement.
- **Secrets in parameter files or outputs.** Use `@secure()`, Key Vault and managed identities.
- **Hard-coded names for global resources.** Storage account and Key Vault names are unique across Azure. Use `uniqueString()` in the name.
- **Old API versions.** Missing properties and missing features. Update the version on purpose, and read the what-if.
- **`dependsOn` everywhere.** Use references, and keep `dependsOn` for the rare gaps.
- **A pipeline identity with Owner on the subscription.** Give the smallest role on the smallest scope.
- **Treating what-if as perfect.** It can miss changes and show noise. Test in a non-production group first.
- **Editing resources in the portal.** The next deployment can undo the change, or fail. Use a deployment stack with deny settings.

## Related pieces {#related}

- [CloudFormation](lesson:cloudformation#change-sets): the AWS equivalent, with change sets and automatic rollback.
- [Terraform](lesson:terraform#what): the multi-cloud tool, and how to choose.
- [Cloud basics](lesson:cloud-basics#cloud-native): the cloud ideas behind all of these.
- [AWS security](lesson:aws-security#organizations): guardrails and accounts, the AWS version of management groups and policy.
- [Deployment strategies](lesson:deployment-strategies#overview): how applications on this infrastructure are released.

## Cheat sheet {#cheatsheet}

| Topic | Remember |
| --- | --- |
| ARM | The service that receives every Azure request and deploys resources. |
| ARM template | A JSON file. Declarative. Parts: parameters, variables, resources, outputs. |
| Bicep | A friendlier language that compiles to an ARM template. |
| state | ARM keeps it. There is no state file. |
| scopes | Resource group, subscription, management group, tenant. Set `targetScope`. |
| incremental | The default. Creates and updates. Leaves other resources alone. |
| complete | Deletes what the template does not mention. Use with great care. |
| what-if | A preview. Create, Modify, Delete, NoChange, Ignore, Deploy. |
| module | A Bicep file with parameters and outputs. Call it with `module`. |
| sharing | Registry (`br:`), Azure Verified Modules, template specs. |
| dependencies | Come from references. `dependsOn` only when needed. |
| secrets | `@secure()`, Key Vault, managed identity. Never in outputs. |
| deployment stack | Remembers what it created, can delete what you drop, can deny edits. |
| pipeline | Lint, what-if, approval, deploy. Workload identity federation. |
| compare | what-if is a change set or a plan. Rollback is not automatic. |

## Interview questions {#questions}

### [basic] What is an ARM template? {#arm-q}

It is a JSON file that describes the Azure resources you want. You send it to Azure Resource Manager, and ARM creates or updates the resources in the right order.

1. It is declarative: you describe the result, not the steps.
2. It has parameters, variables, resources and outputs.
3. ARM keeps the state, so there is no state file.

### [basic] What is Bicep and how does it relate to ARM templates? {#bicep-q}

Bicep is a language for writing the same deployments in a shorter, more readable way. A Bicep file compiles to an ARM template, and ARM only sees the JSON.

So Bicep is not a new service. It gives you simple syntax, modules, automatic dependencies and strong editor support. Use it for new work. You can turn old JSON into Bicep with `az bicep decompile`, and then clean up the result.

### [basic] What is a deployment scope? {#scope-q}

It is the level of the Azure hierarchy that a deployment targets: a resource group, a subscription, a management group or a tenant.

Most deployments target a resource group. Create resource groups, policies and role assignments at the subscription scope, and apply policies across many subscriptions at the management group scope. In Bicep, set it with `targetScope`.

### [basic] What is the difference between incremental and complete mode? {#mode-q}

In **incremental** mode, ARM creates and updates the resources in the template, and leaves other resources in the group alone. It is the default.

In **complete** mode, ARM makes the group match the template, and **deletes** resources that the template does not contain.

Use incremental by default. Use complete only for a group that the template fully owns, after you read the what-if.

### [basic] What does what-if do? {#whatif-q}

It compares the template with the real resources and shows what a deployment would do, without changing anything. Each resource is marked `Create`, `Modify`, `Delete`, `NoChange`, `Ignore` or `Deploy`.

Use it on every pull request, and read it before production. It is the Azure version of a CloudFormation change set and a Terraform plan. It is a strong hint, not a perfect prediction.

### [basic] Why does a storage account name need `uniqueString()`? {#unique-q}

A storage account name must be unique across all of Azure, and use only lowercase letters and digits, 3 to 24 characters. A fixed name will collide with someone else's.

`uniqueString(resourceGroup().id)` makes a stable hash for the resource group, so the same group always gets the same name, and different groups get different names. Add a short prefix to keep it readable.

### [intermediate] How do you keep a secret out of a template? {#secret-q}

Never write it in the template, a parameter file or an output.

1. Mark the parameter `@secure()`, so Azure does not log or show it.
2. Read the value from **Key Vault** at deployment time, from an `existing` vault with `getSecret()`, or a Key Vault reference in the parameter file.
3. Better, remove the secret: use a **managed identity** and Microsoft Entra authentication, so the service has no password.
4. Give the pipeline only the Key Vault role it needs.

### [intermediate] How do dependencies work in Bicep? {#depends-q}

Bicep finds most dependencies by itself. When one resource uses a property of another, for example `storage.id`, Bicep makes the first one wait for the second. This is an **implicit** dependency.

Add `dependsOn` only when no reference exists but the order still matters. Too many `dependsOn` entries slow the deployment and hide the real structure. Independent resources are deployed in parallel.

### [intermediate] What is a module and how do you share one? {#module-q}

A module is a Bicep file that another file calls with `module`. It has parameters and outputs, so it works like a function, and each call becomes a nested deployment.

You can share modules:

- As a local file in the same repository.
- In a **Bicep registry** on an Azure Container Registry, with versions.
- As **Azure Verified Modules** from the public registry.
- As a **template spec**, stored in Azure with access control, for people who deploy but do not edit.

Pin the version you use.

### [intermediate] What is a template spec? {#spec-q}

A template spec is a template stored in Azure as a resource, with versions and role-based access. People with permission can deploy it without access to the source repository.

It suits a platform team that publishes approved patterns, such as a standard network, for other teams to deploy. A Bicep registry module serves the same need when teams build their own deployments from shared code.

### [intermediate] A deployment partly failed. What happens and what do you do? {#fail-q}

By default, ARM does **not** roll back. The resources that were created stay.

1. Read the deployment operations and find the **first** failed resource and its error.
2. Fix the template, the permission, the quota or the name.
3. Deploy again. The deployment is idempotent, so resources that already match are left alone.

A deployment can be set to redeploy the last good deployment on failure. This is not the automatic rollback of CloudFormation, so test it. Use what-if and a non-production group to catch most failures first.

### [intermediate] How does a pipeline sign in to Azure without a stored secret? {#oidc-q}

With **workload identity federation**.

1. Create a federated credential on an app registration or a managed identity. It trusts tokens from the CI system for one repository and one branch or environment.
2. The pipeline asks the CI system for a short-lived token.
3. Azure exchanges the token for access to the resources that the identity may use.

Nothing long-lived is stored, the token expires on its own, and the identity gets a small role on one resource group.

### [intermediate] How do you protect a production resource from accidental deletion? {#lock-q}

Use several layers:

- A **resource lock** (`CanNotDelete`) on the resource or the group. It applies even to owners, until the lock is removed.
- A **deployment stack with deny settings**, so manual edits and deletes are blocked, and removing a resource from the file is a deliberate step.
- **Azure Policy** to stop risky changes.
- **Soft delete and purge protection** on Key Vault and storage.
- A pipeline as the only way to change production, with what-if reviewed.

### [deep] What are deployment stacks and what problem do they solve? {#stack-q}

Plain deployments do not remember what they created. If you delete a resource from the template, an incremental deployment leaves it in Azure, and complete mode is risky.

A **deployment stack** tracks the resources it manages. When you remove one from the template, the stack deletes it or detaches it, as you choose with `--action-on-unmanage`. It can also set **deny settings**, so people and other tools cannot change the managed resources. That gives a life cycle like a CloudFormation stack, with safer clean-up.

### [deep] How would you compare Bicep, CloudFormation and Terraform for a bank on several clouds? {#choose-q}

Compare them on scope, state and skills:

- **Bicep** is Azure only. It has no state file, supports new Azure features at once, and fits an Azure-only team.
- **CloudFormation** is AWS only, with the same benefits on AWS, plus automatic rollback and StackSets.
- **Terraform** works across clouds with one language and one workflow, and a state file that you must protect.

A bank on both clouds often uses Terraform for the shared platform and for consistency, and uses Bicep or CloudFormation where a team works on one cloud and wants first-day support. Pick a standard, write it down, and avoid two tools for the same resource.

### [deep] Design the infrastructure deployment for a bank's Azure payments platform. {#design-q}

1. **Structure.** Management groups with policy, a subscription for each environment and domain, and resource groups for each application.
2. **Code.** Bicep modules in a registry, with versions. A deployment stack for the baseline, with deny settings.
3. **Policy.** Azure Policy denies public access, unapproved regions and unencrypted resources.
4. **Network.** Private endpoints for storage, Key Vault and databases, with public access off.
5. **Identity.** Managed identities for services, Key Vault for secrets, and workload identity federation for the pipeline, with a small role on one resource group.
6. **Pipeline.** Lint, policy scan and what-if on every pull request. A reviewer approves production. Deploy by stage with a smoke test.
7. **Resilience and evidence.** Zone-redundant services, backups tested by restore, locks on stateful resources, and activity logs sent to a protected workspace.

### [coding] Write Bicep for a private, encrypted storage account with versioning and soft delete, an environment parameter and an output. {#coding-storage}

```bicep
@description('The environment name.')
@allowed(['dev', 'stage', 'prod'])
param environment string

param location string = resourceGroup().location

var storageName = 'stmts${uniqueString(resourceGroup().id)}'

resource storage 'Microsoft.Storage/storageAccounts@2023-01-01' = {
  name: storageName
  location: location
  kind: 'StorageV2'
  sku: { name: environment == 'prod' ? 'Standard_GRS' : 'Standard_LRS' }
  properties: {
    minimumTlsVersion: 'TLS1_2'
    supportsHttpsTrafficOnly: true
    allowBlobPublicAccess: false
    allowSharedKeyAccess: false
    publicNetworkAccess: environment == 'prod' ? 'Disabled' : 'Enabled'
    encryption: {
      services: { blob: { enabled: true }, file: { enabled: true } }
      keySource: 'Microsoft.Storage'
    }
  }
  tags: { environment: environment }
}

resource blobs 'Microsoft.Storage/storageAccounts/blobServices@2023-01-01' = {
  parent: storage
  name: 'default'
  properties: {
    isVersioningEnabled: true
    deleteRetentionPolicy: { enabled: true, days: 30 }
    containerDeleteRetentionPolicy: { enabled: true, days: 30 }
  }
}

resource statements 'Microsoft.Storage/storageAccounts/blobServices/containers@2023-01-01' = {
  parent: blobs
  name: 'statements'
  properties: { publicAccess: 'None' }
}

output storageName string = storage.name
output blobEndpoint string = storage.properties.primaryEndpoints.blob
```

Explain these points:

- `uniqueString()` makes the globally unique name, and the `@allowed` decorator limits the environment.
- The account allows only **TLS 1.2 and HTTPS**, blocks **public blob access**, and turns off shared key access, so clients must use Microsoft Entra identities.
- In production the account has no public network access. Reach it through a private endpoint.
- **Versioning and soft delete** let you recover from an overwrite or a delete. Both blob and container deletes are covered.
- `parent:` links the child resources, and the references make the order automatic.
- Outputs return the name and endpoint, and no secret.

### [coding] Write the ARM JSON for the same storage account, and explain the difference from Bicep. {#coding-arm}

```json
{
  "$schema": "https://schema.management.azure.com/schemas/2019-04-01/deploymentTemplate.json#",
  "contentVersion": "1.0.0.0",
  "parameters": {
    "environment": { "type": "string", "allowedValues": ["dev", "stage", "prod"] },
    "location": { "type": "string", "defaultValue": "[resourceGroup().location]" }
  },
  "variables": {
    "storageName": "[concat('stmts', uniqueString(resourceGroup().id))]"
  },
  "resources": [
    {
      "type": "Microsoft.Storage/storageAccounts",
      "apiVersion": "2023-01-01",
      "name": "[variables('storageName')]",
      "location": "[parameters('location')]",
      "kind": "StorageV2",
      "sku": { "name": "[if(equals(parameters('environment'), 'prod'), 'Standard_GRS', 'Standard_LRS')]" },
      "properties": {
        "minimumTlsVersion": "TLS1_2",
        "supportsHttpsTrafficOnly": true,
        "allowBlobPublicAccess": false,
        "allowSharedKeyAccess": false
      }
    },
    {
      "type": "Microsoft.Storage/storageAccounts/blobServices",
      "apiVersion": "2023-01-01",
      "name": "[concat(variables('storageName'), '/default')]",
      "dependsOn": ["[resourceId('Microsoft.Storage/storageAccounts', variables('storageName'))]"],
      "properties": {
        "isVersioningEnabled": true,
        "deleteRetentionPolicy": { "enabled": true, "days": 30 }
      }
    }
  ],
  "outputs": {
    "storageName": { "type": "string", "value": "[variables('storageName')]" }
  }
}
```

Explain these points:

- The result is the same, but every expression is a string in brackets, such as `"[if(equals(...), ...)]"`.
- The child resource needs a name with a slash (`account/default`) and an explicit `dependsOn` with `resourceId()`. Bicep does both with `parent:` and a reference.
- Bicep compiles to JSON like this, so `az bicep build` shows you exactly what ARM runs.
- Reading and reviewing the JSON is harder, which is why new work uses Bicep.

### [coding] Write a Bicep module that is called in a loop for several apps, and show the call with a condition and a Key Vault secret. {#coding-module}

```bicep
// modules/app.bicep
param appName string
param location string
param planId string
@secure()
param dbPassword string

resource app 'Microsoft.Web/sites@2023-12-01' = {
  name: 'app-${appName}-${uniqueString(resourceGroup().id)}'
  location: location
  identity: { type: 'SystemAssigned' }          // a managed identity, no stored password
  properties: {
    serverFarmId: planId
    httpsOnly: true
    siteConfig: {
      minTlsVersion: '1.2'
      appSettings: [
        { name: 'DB_PASSWORD', value: dbPassword }
      ]
    }
  }
}

output principalId string = app.identity.principalId
```

```bicep
// main.bicep
param location string = resourceGroup().location
param deployWorker bool = true

resource vault 'Microsoft.KeyVault/vaults@2023-07-01' existing = {
  name: 'kv-payments-prod'
}

resource plan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: 'plan-payments'
  location: location
  sku: { name: 'P1v3' }
  kind: 'linux'
  properties: { reserved: true }
}

var apps = deployWorker ? ['api', 'worker'] : ['api']

module appModules 'modules/app.bicep' = [for name in apps: {
  name: 'app-${name}'
  params: {
    appName: name
    location: location
    planId: plan.id
    dbPassword: vault.getSecret('db-password')   // goes from Key Vault to the deployment
  }
}]

output principals array = [for (name, i) in apps: appModules[i].outputs.principalId]
```

Explain these points:

- The module has its own parameters, and returns an output. Each call is a nested deployment named `app-api`, `app-worker`.
- The **loop** creates one module call for each app, and `deployWorker` changes the list, which acts as a condition.
- `existing` reads the vault without creating it, and `getSecret()` passes the secret **straight from Key Vault**, so it is not in the file or the parameters. The module parameter is `@secure()`.
- Each app has a **system-assigned managed identity**, and the output is its principal id, so the pipeline can grant it a role without any key.
- In a real design the app would read the secret from Key Vault itself, with a Key Vault reference, and the app setting would not hold the value.
