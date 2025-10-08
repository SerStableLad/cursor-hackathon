import { useId, useMemo } from 'react'

export interface UseFormFieldIdsOptions {
  id?: string
  name?: string
  hasHelp?: boolean
  hasError?: boolean
  describedBy?: string
}

export interface FormFieldIdsResult {
  inputId: string
  helpId?: string
  errorId?: string
  describedBy?: string
}

export function useFormFieldIds({ id, name, hasHelp, hasError, describedBy }: UseFormFieldIdsOptions): FormFieldIdsResult {
  const reactId = useId()
  const inputId = id || name || `input-${reactId}`

  return useMemo(() => {
    const helpId = hasHelp ? `${inputId}-help` : undefined
    const errorId = hasError ? `${inputId}-error` : undefined
    const describedByIds = [describedBy, hasError ? errorId : undefined, !hasError ? helpId : undefined]
      .filter(Boolean)
      .join(' ')

    return {
      inputId,
      helpId,
      errorId,
      describedBy: describedByIds.length ? describedByIds : undefined,
    }
  }, [describedBy, hasError, hasHelp, inputId])
}
