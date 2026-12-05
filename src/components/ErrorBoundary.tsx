import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Neočekivana greška u aplikaciji.',
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Majstorteka ErrorBoundary:', error, errorInfo);
  }

  private getReadableMessage(): string {
    try {
      const parsed = JSON.parse(this.state.message) as {
        error?: string;
        operationType?: string;
      };
      if (parsed && parsed.error) {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'Nemate potrebnu dozvolu za ovu akciju u bazi podataka. Prijavite se ponovo putem Google naloga i pokušajte opet.';
        }
        if (parsed.error.toLowerCase().includes('quota')) {
          return 'Dnevni limit baze podataka je privremeno dostignut. Pokušajte ponovo kasnije.';
        }
        return 'Došlo je do problema u komunikaciji sa Firestore bazom podataka.';
      }
    } catch {
      // Plain error message
    }
    return 'Došlo je do neočekivane greške prilikom prikaza stranice.';
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F9FC] flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h1 className="font-display text-lg font-bold text-slate-900">
                Ups, došlo je do greške
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                {this.getReadableMessage()}
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#F97316] hover:bg-[#EA580C] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Osveži stranicu</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
