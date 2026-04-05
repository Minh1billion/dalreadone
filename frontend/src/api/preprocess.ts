import { api } from './axios'

export type PreprocessStatus = 'pending' | 'running' | 'done' | 'error'
export type SuggestStatus    = 'pending' | 'running' | 'done' | 'error'

export type PreprocessTask = {
  task_id:    string
  file_id:    number
  status:     PreprocessStatus
  step:       string | null
  progress:   number
  preview:    Record<string, unknown>[] | null
  error:      string | null
  created_at: string
}

export type PreprocessConfirmed = {
  file_id:    number
  filename:   string
  project_id: number
}

export type SuggestTask = {
  task_id:        string
  eda_task_id:    string
  review_task_id: string | null
  status:         SuggestStatus
  progress:       number
  result:         OperationConfig[] | null
  error:          string | null
}

export type OperationConfig =
  | { operation: 'missing';     strategy: MissingStrategyConfig;    cols: string[] | null }
  | { operation: 'encoding';    strategy: EncodingStrategyConfig;   cols: string[] | null }
  | { operation: 'outlier';     strategy: OutlierStrategyConfig;    cols: string[] | null }
  | { operation: 'scaling';     strategy: ScalingStrategyConfig;    cols: string[] | null }
  | { operation: 'drop';        strategy: DropStrategyConfig;       cols: string[] | null }
  | { operation: 'cast';        strategy: CastStrategyConfig;       cols: string[] }
  | { operation: 'feature';     strategy: FeatureStrategyConfig;    cols: string[] | null }
  | { operation: 'custom_code'; strategy: CustomCodeStrategyConfig; cols: null }

export type MissingStrategyConfig =
  | { type: 'mean' }
  | { type: 'median' }
  | { type: 'mode' }
  | { type: 'constant'; fill_value: string | number }
  | { type: 'drop_row' }
  | { type: 'drop_col' }

export type EncodingStrategyConfig =
  | { type: 'onehot' }
  | { type: 'ordinal'; order: Record<string, unknown[]> | null }
  | { type: 'label' }

export type OutlierStrategyConfig =
  | { type: 'iqr'; action: 'clip' | 'drop' }
  | { type: 'zscore'; threshold: number; action: 'clip' | 'drop' }
  | { type: 'percentile_clip'; lower: number; upper: number }

export type ScalingStrategyConfig =
  | { type: 'minmax'; feature_range: [number, number] }
  | { type: 'standard' }
  | { type: 'robust' }

export type DropStrategyConfig =
  | { type: 'drop_columns' }
  | { type: 'drop_duplicates'; keep: 'first' | 'last' }

export type CastStrategyConfig = {
  type:      'cast'
  dtype_map: Record<string, string>
}

export type FeatureStrategyConfig =
  | { type: 'lambda';  expressions: { output_col: string; fn: string }[] }
  | { type: 'binning'; bins_map: Record<string, { output_col: string; bins: number | number[]; labels?: string[]; right?: boolean }> }

export type CustomCodeStrategyConfig = {
  type: 'custom_code'
  code: string
}

export const preprocessApi = {
  run: (fileId: number, steps: OperationConfig[]) =>
    api.post<PreprocessTask>('/preprocess/run', { file_id: fileId, steps }),

  status: (taskId: string) =>
    api.get<PreprocessTask>(`/preprocess/status/${taskId}`),

  confirm: (taskId: string) =>
    api.post<PreprocessConfirmed>(`/preprocess/confirm/${taskId}`),

  cancel: (taskId: string) =>
    api.delete(`/preprocess/cancel/${taskId}`),
}

export const suggestApi = {
  start: (edaTaskId: string, reviewTaskId: string) =>
    api.post<{ task_id: string }>('/preprocess/suggest', {
      eda_task_id:    edaTaskId,
      review_task_id: reviewTaskId,
    }),

  startFromEda: (edaTaskId: string) =>
    api.post<{ task_id: string }>('/preprocess/suggest', {
      eda_task_id:    edaTaskId,
      review_task_id: null,
    }),

  status: (taskId: string) =>
    api.get<SuggestTask>(`/preprocess/suggest/${taskId}`),

  cancel: (taskId: string) =>
    api.delete(`/preprocess/suggest/${taskId}`),
}