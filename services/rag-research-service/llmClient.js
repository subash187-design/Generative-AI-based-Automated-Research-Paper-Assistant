import OpenAI from 'openai'
import { AppError, settings } from '@research-assistant/shared'

export class LLMConfigurationError extends AppError {
  constructor(message = 'LLM API key is not configured. Please set LLM_API_KEY in .env.') {
    super(message, 503)
  }
}

export class LLMAuthenticationError extends AppError {
  constructor(message = 'LLM provider authentication failed.') {
    super(message, 503)
  }
}

export class LLMRateLimitError extends AppError {
  constructor(message = 'LLM provider rate limit exceeded. Please retry shortly.') {
    super(message, 429)
  }
}

export class LLMProviderError extends AppError {
  constructor(message = 'LLM provider service failed or timed out.') {
    super(message, 502)
  }
}

export class OpenAILLMClient {
  constructor({
    apiKey = settings.LLM_API_KEY,
    baseUrl = settings.LLM_BASE_URL,
    model = settings.LLM_MODEL_NAME,
    timeoutMs = settings.LLM_REQUEST_TIMEOUT_MS,
  } = {}) {
    this.apiKey = (apiKey || '').trim()
    this.baseUrl = (baseUrl || '').trim() || undefined
    this.model = model
    this.timeoutMs = timeoutMs
    this._client = null
  }

  _getClient() {
    if (!this.apiKey || ['your-api-key-here', 'placeholder', ''].includes(this.apiKey)) {
      throw new LLMConfigurationError(
        'LLM API key is not configured. Please set LLM_API_KEY or OPENAI_API_KEY in .env.'
      )
    }
    if (!this._client) {
      const opts = { apiKey: this.apiKey, timeout: this.timeoutMs }
      if (this.baseUrl) opts.baseURL = this.baseUrl
      this._client = new OpenAI(opts)
    }
    return this._client
  }

  async generate({
    prompt,
    systemPrompt,
    temperature = settings.LLM_TEMPERATURE,
    maxTokens = settings.LLM_MAX_TOKENS,
    responseFormat = null,
  }) {
    const client = this._getClient()
    try {
      const payload = {
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt },
        ],
        temperature,
        max_tokens: maxTokens,
      }
      if (responseFormat) {
        payload.response_format = responseFormat
      }
      const response = await client.chat.completions.create(payload)
      const content = response?.choices?.[0]?.message?.content
      if (!content) {
        throw new LLMProviderError('LLM returned an empty response.')
      }
      return content
    } catch (err) {
      if (err instanceof AppError) throw err
      const status = err?.status || err?.statusCode
      if (status === 401 || status === 403) {
        throw new LLMAuthenticationError('LLM API key rejected by provider.')
      }
      if (status === 429) {
        throw new LLMRateLimitError('LLM provider rate limit exceeded. Please retry shortly.')
      }
      throw new LLMProviderError(`LLM provider error: ${err?.message || 'Unknown failure'}`)
    }
  }
}

export class MockLLMClient {
  constructor({ fixedResponse = null, simulateError = null } = {}) {
    this.fixedResponse = fixedResponse
    this.simulateError = simulateError
  }

  async generate({ prompt, systemPrompt }) {
    if (this.simulateError) throw this.simulateError
    if (this.fixedResponse !== null) return this.fixedResponse

    const matches = [...String(prompt).matchAll(/\[S(\d+)\]/g)].map((m) => m[1])
    if (matches.length === 0 || prompt.toLowerCase().includes('no retrieved paper chunks')) {
      return 'Based on the provided research papers, there is insufficient evidence to answer this question.'
    }

    const unique = [...new Set(matches)]
    const c1 = `[S${unique[0]}]`
    const c2 = unique.length > 1 ? `[S${unique[1]}]` : c1
    const citedTags = unique.slice(0, 2).map((s) => `[S${s}]`).join(' ')

    const lowPrompt = prompt.toLowerCase()
    const lowSys = systemPrompt.toLowerCase()

    if (lowPrompt.includes('summarize') || lowSys.includes('document summarization')) {
      return JSON.stringify({
        executive_summary: `This research presents an architecture relying on attention and dense representation learning ${c1}. Experimental results confirm strong accuracy and efficiency ${c2}.`,
        problem_motivation: `Traditional models encounter sequential computation bottlenecks ${c1}.`,
        objectives: `To establish a scalable method grounded in empirical validation ${c1}.`,
        methodology: `The system integrates stacked multi-head self-attention and residual layers ${c1} ${c2}.`,
        dataset_experiments: `Evaluated on standard academic benchmarks with controlled baselines ${c2}.`,
        findings_results: `Achieved competitive benchmark improvements over baseline models ${c2}.`,
        contributions_significance: `Introduced an extensible formulation supported by empirical ablation studies ${c1}.`,
        limitations: `Computational cost scales significantly with input length ${c2}.`,
        future_work: `Extending evaluation to broader domains and larger context windows ${c2}.`,
      })
    }

    if (lowPrompt.includes('compare') || lowSys.includes('comparative evaluation')) {
      return JSON.stringify({
        comparison_overview: `Comparative evaluation highlights distinct architectural inductive biases across the selected papers ${c1} ${c2}.`,
        criteria_comparisons: [
          {
            criterion: 'Proposed Methodology',
            paper_findings: {
              paper_1: `Uses attention-driven sequence modeling ${c1}.`,
              paper_2: `Uses structured residual learning blocks ${c2}.`,
            },
            synthesis: `Both papers address gradient flow and representation quality through distinct structural mechanisms ${c1} ${c2}.`,
          },
          {
            criterion: 'Evaluation Benchmarks',
            paper_findings: {
              paper_1: `Evaluated on domain translation/sequence tasks ${c1}.`,
              paper_2: `Evaluated on recognition benchmarks ${c2}.`,
            },
            synthesis: `Direct quantitative metric ranking is not applicable across differing task domains ${c1} ${c2}.`,
          },
        ],
        similarities: [
          `Both works leverage residual connections to stabilize deep model optimization ${c1} ${c2}.`,
        ],
        differences: [
          `The studies differ in primary task domain, dataset benchmarks, and model architecture ${c1} ${c2}.`,
        ],
        conflicting_findings: [],
        limitations_of_comparison: [
          'Direct quantitative comparison of accuracy is bounded by distinct benchmark datasets.',
        ],
      })
    }

    if (
      lowSys.includes('reproducibility') ||
      lowSys.includes('methodology and reproducibility') ||
      (lowPrompt.includes('analyze') && lowPrompt.includes('methodology'))
    ) {
      return JSON.stringify({
        summary: `Targeted examination identifies key methodological and empirical properties ${c1} ${c2}.`,
        findings: {
          architecture_design: `Layered model configuration evaluated against baselines ${c1}.`,
          evaluation_metrics: `Standard domain metrics reported in the experimental section ${c2}.`,
        },
        author_reported_limitations: [
          `Authors note computational complexity and sequence-length constraints ${c2}.`,
        ],
        inferred_limitations: [
          {
            description: 'High memory footprint during long-context inference.',
            reasoning: `Reported scaling requirements ${c2} imply elevated memory overhead on CPU-only hardware.`,
            supporting_sources: [c1.replace(/[\[\]]/g, '')],
          },
        ],
        uncertainty_or_missing_info: [
          'Full hyperparameter sweep variance was not reported in the retrieved excerpts.',
        ],
      })
    }

    if (lowPrompt.includes('research gap') || lowSys.includes('research-gap evaluation')) {
      return JSON.stringify({
        overview: `Synthesis of the evaluated corpus surfaces actionable research opportunities ${c1} ${c2}.`,
        gaps: [
          {
            gap_id: 'GAP-1',
            title: 'Sub-quadratic Scaling for Long Academic Documents',
            category: 'methodological',
            description: `Evaluated formulations incur elevated computational cost on extended inputs ${c1}.`,
            gap_nature: 'author_reported_limitation',
            evidence_and_reasoning: `Authors acknowledge memory/compute bottlenecks as sequence length increases ${c1}.`,
            supporting_paper_ids: [],
            suggested_research_direction:
              'Investigate sparse or linear-complexity attention mechanisms on multi-thousand-token inputs.',
            evidence_strength: 'strong',
          },
          {
            gap_id: 'GAP-2',
            title: 'Cross-Domain Generalization Under Low-Resource Settings',
            category: 'dataset_coverage',
            description: `Experiments focus primarily on standard high-resource datasets ${c2}.`,
            gap_nature: 'inferred_opportunity',
            evidence_and_reasoning: `Evaluation does not measure transfer performance on low-resource specialized corpora ${c2}.`,
            supporting_paper_ids: [],
            suggested_research_direction:
              'Benchmark domain adaptation strategies on specialized low-resource collections.',
            evidence_strength: 'moderate',
          },
        ],
        overall_limitations: [
          'Gaps identified reflect only the selected papers and do not constitute an exhaustive survey of all published literature.',
        ],
      })
    }

    return `Based on the provided research papers, the retrieved evidence describes the core mechanisms and findings of the study ${citedTags}. Every cited detail maps directly to the retrieved source passages.`
  }
}

export function getLlmClient() {
  if (settings.LLM_PROVIDER === 'mock' || process.env.NODE_TEST_CONTEXT) {
    return new MockLLMClient()
  }
  if (settings.LLM_PROVIDER === 'openai') {
    return new OpenAILLMClient()
  }
  throw new LLMConfigurationError(
    `Unsupported LLM provider '${settings.LLM_PROVIDER}'. Must be 'openai' or 'mock'.`
  )
}
