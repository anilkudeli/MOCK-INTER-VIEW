import { createContext, useContext, useEffect, useId } from 'react'

export const UnsavedChangesContext = createContext(null)

export function useUnsavedChanges(isDirty) {
  const updateUnsavedForm = useContext(UnsavedChangesContext)
  const formId = useId()
  if (!updateUnsavedForm) {
    throw new Error('useUnsavedChanges must be used inside DashboardLayout')
  }

  useEffect(() => {
    updateUnsavedForm(formId, isDirty)
    return () => updateUnsavedForm(formId, false)
  }, [formId, isDirty, updateUnsavedForm])

  useEffect(() => {
    if (!isDirty) return undefined
    const warnBeforeUnload = (event) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    return () => window.removeEventListener('beforeunload', warnBeforeUnload)
  }, [isDirty])
}
