import React, { useState } from 'react';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Loader2, ShieldCheck } from 'lucide-react';
import {
  W5H1H_FIELDS,
  W5H1H_LABELS_ZH,
  W5H1H_PLACEHOLDERS,
  isAiFormValidateEnabled,
  emptyW5h1hFields,
  gateW5h1hSubmit,
} from '@/lib/fiveWOneH';

/**
 * Case 51 — shared 5W1H input (form 6 fields OR AI validate on free text).
 */
export default function FiveWOneHInput({
  aiMode = isAiFormValidateEnabled(),
  fields,
  onFieldsChange,
  aiText = '',
  onAiTextChange,
  context = '',
  validationMessage = '',
  onValidationMessageChange,
  onAiValidated,
  aiTextLabel = '備註（5W1H）',
  aiTextPlaceholder = '請涵蓋何人、何事、何時、何地、原因、如何…',
  className = '',
}) {
  const [validating, setValidating] = useState(false);

  const setMessage = (msg) => {
    if (onValidationMessageChange) onValidationMessageChange(msg || '');
  };

  const runValidate = async () => {
    setValidating(true);
    setMessage('');
    try {
      const result = await gateW5h1hSubmit({
        aiMode,
        fields,
        aiText,
        context,
      });
      setMessage(result.message || (result.complete ? '5W1H 內容完整。' : '請補充 5W1H 內容。'));
      onAiValidated?.(Boolean(result.complete));
      return result;
    } catch (err) {
      const msg = err?.message || '驗證失敗，請稍後再試。';
      setMessage(msg);
      onAiValidated?.(false);
      return { complete: false, message: msg };
    } finally {
      setValidating(false);
    }
  };

  if (aiMode) {
    return (
      <div className={`space-y-2 ${className}`}>
        <label className="text-xs font-medium text-muted-foreground block">
          {aiTextLabel} <span className="text-destructive">*</span>
        </label>
        <Textarea
          value={aiText}
          onChange={(e) => {
            onAiTextChange?.(e.target.value);
            onAiValidated?.(false);
            if (validationMessage) setMessage('');
          }}
          placeholder={aiTextPlaceholder}
          className="min-h-[100px] text-sm"
        />
        <p className="text-[11px] text-muted-foreground">
          內容須涵蓋：何人、何事、何時、何地、原因、如何。可點「AI 驗證」檢查完整性。
        </p>
        {validationMessage && (
          <p className={`text-xs rounded-md px-2.5 py-2 ${validationMessage.includes('完整') ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
            {validationMessage}
          </p>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="gap-1.5"
          disabled={validating || !String(aiText || '').trim()}
          onClick={runValidate}
        >
          {validating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ShieldCheck className="w-3.5 h-3.5" />}
          AI 驗證
        </Button>
      </div>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      <p className="text-xs font-semibold text-muted-foreground">5W1H 紀錄 <span className="text-destructive">*</span></p>
      {W5H1H_FIELDS.map((key) => (
        <div key={key}>
          <label className="text-xs font-medium text-muted-foreground mb-1 block">{W5H1H_LABELS_ZH[key]}</label>
          {key === 'what' || key === 'why' || key === 'how' ? (
            <Textarea
              value={fields?.[key] ?? ''}
              onChange={(e) => onFieldsChange?.({ ...(fields || emptyW5h1hFields()), [key]: e.target.value })}
              placeholder={W5H1H_PLACEHOLDERS[key]}
              className="min-h-[56px] text-sm"
            />
          ) : (
            <Input
              value={fields?.[key] ?? ''}
              onChange={(e) => onFieldsChange?.({ ...(fields || emptyW5h1hFields()), [key]: e.target.value })}
              placeholder={W5H1H_PLACEHOLDERS[key]}
              className="h-9 text-sm"
            />
          )}
        </div>
      ))}
      {validationMessage && (
        <p className="text-xs text-destructive bg-destructive/5 border border-destructive/20 rounded-md px-2.5 py-2">
          {validationMessage}
        </p>
      )}
    </div>
  );
}

export { gateW5h1hSubmit, buildW5h1hPayload, isAiFormValidateEnabled } from '@/lib/fiveWOneH';
export { emptyW5h1hFields } from '@/lib/fiveWOneH';
