'use client'

import { useRef, useState } from 'react';
import { Controller, SubmitHandler, useForm } from 'react-hook-form';
import { UploadForm as UploadFormSchema } from '@/schema/UploadForm';
import z from 'zod';
import { Textarea } from './ui/textarea';
import { Button } from './ui/button';
import { Field, FieldError, FieldGroup, FieldLabel } from './ui/field';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './ui/card';
import { zodResolver } from '@hookform/resolvers/zod';
import { cn } from '@/lib/utils';
import { FileText, Upload, X } from 'lucide-react';
import { useRouter } from 'next/navigation';

const UploadForm = () => {
  type UploadFormType = z.infer<typeof UploadFormSchema>

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const router = useRouter();


  const fileInputRef = useRef<HTMLInputElement>(null);

  const { handleSubmit, control, formState: { errors } } = useForm<UploadFormType>({
    defaultValues: {
      jobDescription: '',
      resume: undefined,
    },
    resolver: zodResolver(UploadFormSchema),
  });

  const onSubmit: SubmitHandler<UploadFormType> = async (data: UploadFormType) => {
    try {
      setIsSubmitting(true);
      const formData = new FormData();
      formData.append('jobDescription', data.jobDescription);
      formData.append('resume', data.resume);
      const res = await fetch(process.env.NEXT_PUBLIC_API_URL + '/upload', {
        method: 'POST',
        body: formData
      });
      if (! res.ok ) {
        console.log('Error response from server:', res);
        setServerError('Something went wrong! Please try again.');
        return;
      }
      const result = await res.json();
      router.push('session/' + result.sessionId);
    } catch(er) {
      console.log(er);
      setServerError('Something went wrong! Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="w-full max-w-lg">
      <CardHeader>
        <CardTitle>Upload your resume</CardTitle>
        <CardDescription>
          Paste the job description and upload your resume to get started.
        </CardDescription>
      </CardHeader>
      <form onSubmit={handleSubmit(onSubmit)}>
        <CardContent>
          <FieldGroup>
            <Controller
              name="jobDescription"
              control={control}
              render={({ field }) => (
                <Field data-invalid={!!errors.jobDescription}>
                  <FieldLabel htmlFor="jobDescription">Job description</FieldLabel>
                  <Textarea
                    id="jobDescription"
                    placeholder="Paste the job description here..."
                    rows={4}
                    className="field-sizing-fixed"
                    aria-invalid={!!errors.jobDescription}
                    {...field}
                  />
                  <FieldError errors={[errors.jobDescription]} />
                </Field>
              )}
            />
            <Controller
              name="resume"
              control={control}
              render={({ field }) => (
                <Field data-invalid={!!errors.resume}>
                  <FieldLabel htmlFor="resume">Resume</FieldLabel>
                  <input
                    id="resume"
                    type="file"
                    accept=".pdf,.txt"
                    className="hidden"
                    name={field.name}
                    onBlur={field.onBlur}
                    ref={(el) => {
                      field.ref(el);
                      fileInputRef.current = el;
                    }}
                    aria-invalid={!!errors.resume}
                    onChange={(e) => field.onChange(e.target.files?.[0])}
                  />
                  {field.value ? (
                    <div className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-muted/30 px-4 py-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <FileText className="size-5 shrink-0 text-muted-foreground" />
                        <span className="truncate text-sm">{field.value.name}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          field.onChange(undefined);
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="shrink-0 rounded-full p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                        aria-label="Remove file"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className={cn(
                        'flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-border p-6 text-muted-foreground transition-colors hover:border-primary hover:text-primary',
                        errors.resume && 'border-destructive/50 text-destructive'
                      )}
                    >
                      <Upload className="size-6" />
                      <span className="text-sm">Click to upload resume</span>
                    </button>
                  )}
                  <FieldError errors={[errors.resume]} />
                </Field>
              )}
            />
          </FieldGroup>
          {serverError && (<p className='text-sm text-destructive'>{serverError}</p>)}
        </CardContent>
        <CardFooter className='mt-5'>
          <Button type="submit" className="w-full" disabled={isSubmitting}>
            {isSubmitting ? 'Submitting...' : 'Submit'}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

export default UploadForm
