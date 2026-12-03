# Design: Promo Trial

## Architecture

Promo trials reuse the existing Cauldron pipeline with domain-specific adaptations:

1. **Input generation**: pluggable per domain (tabletop vs promo)
2. **Trial execution**: unchanged, the Cauldron handles all engines identically
3. **Post-trial analysis**: domain-specific margin checks run after clustering

## Components

### 1. createCell fix (coven/src/summon/index.ts)

**Current**: always copies `rulebook.md`, crashes if missing

**Fix**: conditional copy based on file existence
```typescript
if (existsSync(join(subjectPath, "rulebook.md"))) {
  cpSync(join(subjectPath, "rulebook.md"), join(cell, "inputs", "rulebook.md"));
}
if (existsSync(join(subjectPath, "promotions.md"))) {
  cpSync(join(subjectPath, "promotions.md"), join(cell, "inputs", "promotions.md"));
}
if (existsSync(join(subjectPath, "catalog.csv"))) {
  cpSync(join(subjectPath, "catalog.csv"), join(cell, "inputs", "catalog.csv"));
}
```

### 2. Cart generator (apps/promo/src/carts.ts)

**Signature**:
```typescript
export function generateCartInput(
  grimoire: Grimoire,
  catalogRows: CatalogRow[],
  seed: number
): Input
```

**Algorithm**:
- Use SeededRng (xorshift32) from coven/src/inputs.ts
- Cart size: 1-4 items
- For each item: pick random sku, qty 1-6
- Codes: 0-2 from grimoire.components.code.values
- firstOrder: boolean from rng

**Shape** (matches grimoire.inputs):
```json
{
  "cart": [{ "sku": "CST-VAMP", "qty": 2 }],
  "codes": ["BOO10"],
  "firstOrder": false
}
```

### 3. Input generator discovery (coven/src/trial-command.ts)

**Algorithm**:
```typescript
// From subjectPath (e.g., apps/promo/stores/demo)
// Check for apps/promo/src/carts.ts
const appRoot = resolve(subjectPath, "../..")
const generatorPath = join(appRoot, "src", "carts.ts")

let inputGenerator: (grimoire: Grimoire, seed: number) => Input
if (existsSync(generatorPath)) {
  const mod = await import(pathToFileURL(generatorPath).href)
  // For promo, also load catalog
  const catalogPath = resolve(subjectPath, "catalog.csv")
  const catalog = parseCatalog(catalogPath)
  inputGenerator = (grimoire, seed) => mod.generateCartInput(grimoire, catalog, seed)
} else {
  inputGenerator = (grimoire, seed) => generateInput(grimoire, seed)
}
```

### 4. Margin finding (coven/src/cauldron/margin-check.ts)

**After clustering, before returning**:

```typescript
interface MarginFinding {
  kind: "exploit" | "ambiguity"
  cart: Input
  engineTotals: { a: number; b: number; c: number }
  cost: number
  loss: number
}

function checkMargins(
  engines: Engines,
  inputs: Input[],
  catalogRows: CatalogRow[]
): MarginFinding[]
```

For each input:
1. Run all three engines to completion
2. Read `state.counters.total` (or via `observe()`)
3. Compute cart cost from catalog
4. If `total < cost`:
   - If all engines agree on total: `exploit`
   - If engines disagree: `ambiguity`
5. Shrink: keep only smallest cart per (kind, loss) tuple

Sort by descending loss.

### 5. Log reorganization

**Current**: logs go to `<subject>/reports/guard/` and `<subject>/reports/summons/`

**New**: logs go to `<repo-root>/reports/guard/` and `<repo-root>/reports/summons/`

Find repo root:
```typescript
// In summon-command.ts
const REPO = resolve(dirname(fileURLToPath(import.meta.url)), "../..")
const guardPath = resolve(REPO, "reports", "guard")
const summonsPath = resolve(REPO, "reports", "summons")
```

## Data flow

```
Trial command
  ↓
Load grimoire + discover generator
  ↓
Generate N inputs (carts)
  ↓
Run cauldron (unchanged)
  ↓
Cluster divergences (unchanged)
  ↓
Check margins (new, promo-only)
  ↓
Write report with clusters + marginFindings
```

## Testing strategy

- **createCell**: unit test with mock promo structure
- **Cart generator**: property tests (determinism, schema match)
- **Margin check**: unit tests with known exploits
- **Integration**: trial run on demo store (manual)
