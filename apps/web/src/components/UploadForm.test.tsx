import { configureStore } from '@reduxjs/toolkit';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { sessionSlice } from '@/lib/redux/services/sessionSlice';
import UploadForm from './UploadForm';

// vi.mock calls are moved to the top of the file before anything runs, so
// the fakes they use have to be created with vi.hoisted.
const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  uploadFiles: vi.fn(),
  uploadState: { isLoading: false, error: undefined as unknown },
}));

// The form calls useRouter() from Next.js. Outside a Next app there is no
// router, so we give it a fake one and check where it navigates.
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mocks.push }),
}));

// Replace the RTK Query upload hook, so no request is sent.
vi.mock('@/lib/redux/services/apiSlice', () => ({
  useUploadFilesMutation: () => [mocks.uploadFiles, mocks.uploadState],
}));

const VALID_JD = 'We are hiring a senior React developer.';

function renderForm() {
  const store = configureStore({ reducer: { session: sessionSlice.reducer } });
  render(
    <Provider store={store}>
      <UploadForm />
    </Provider>,
  );
  return { store, user: userEvent.setup() };
}

describe('UploadForm', () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.uploadFiles.mockReset();
    mocks.uploadState.isLoading = false;
    mocks.uploadState.error = undefined;
  });

  it('shows both errors when submitted empty, and sends nothing', async () => {
    const { user } = renderForm();

    await user.click(screen.getByRole('button', { name: 'Submit' }));

    expect(await screen.findByText('Job description must be at least 10 characters long.')).toBeInTheDocument();
    expect(screen.getByText('Please upload your resume')).toBeInTheDocument();
    expect(mocks.uploadFiles).not.toHaveBeenCalled();
  });

  it('shows the chosen file name and lets you remove it', async () => {
    const { user } = renderForm();
    const file = new File(['My resume'], 'resume.pdf', { type: 'application/pdf' });

    await user.upload(screen.getByLabelText('Resume'), file);
    expect(screen.getByText('resume.pdf')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove file' }));
    expect(screen.queryByText('resume.pdf')).not.toBeInTheDocument();
    expect(screen.getByText('Click to upload resume')).toBeInTheDocument();
  });

  it('uploads the form, saves the session id and opens the session page', async () => {
    mocks.uploadFiles.mockReturnValue({
      unwrap: () => Promise.resolve({ sessionId: 'session-1' }),
    });
    const { store, user } = renderForm();
    const file = new File(['My resume'], 'resume.pdf', { type: 'application/pdf' });

    await user.type(screen.getByLabelText('Job description'), VALID_JD);
    await user.upload(screen.getByLabelText('Resume'), file);
    await user.click(screen.getByRole('button', { name: 'Submit' }));

    // What was sent to the API
    const formData = mocks.uploadFiles.mock.calls[0][0] as FormData;
    expect(formData.get('jobDescription')).toBe(VALID_JD);
    expect((formData.get('resume') as File).name).toBe('resume.pdf');

    // What happened after
    expect(store.getState().session.sessionId).toBe('session-1');
    expect(mocks.push).toHaveBeenCalledWith('/session/session-1');
  });

  it('shows a message when the upload fails', () => {
    mocks.uploadState.error = { status: 500 };
    renderForm();

    expect(screen.getByText('Something went wrong! Please try again.')).toBeInTheDocument();
  });

  it('disables the button while uploading', () => {
    mocks.uploadState.isLoading = true;
    renderForm();

    expect(screen.getByRole('button', { name: 'Submitting...' })).toBeDisabled();
  });
});
