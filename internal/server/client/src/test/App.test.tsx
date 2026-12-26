import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from '../App';

vi.mock('../Layout', () => ({
    Layout: () => <div>Application layout</div>,
}));

describe('App', () => {
    it('renders the theme, snackbar provider, and layout', () => {
        render(<App />);
        expect(screen.getByText('Application layout')).toBeInTheDocument();
    });
});
