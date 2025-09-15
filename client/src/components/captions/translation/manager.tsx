import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { CaptionSegment } from "@shared/schema";

interface TranslationManagerProps {
  projectId: string;
  segments: CaptionSegment[];
  sourceLanguage: string;
  targetLanguage: string;
}

const languages = [
  { code: 'en-US', name: 'English' },
  { code: 'es-ES', name: 'Spanish' },
  { code: 'fr-FR', name: 'French' },
  { code: 'de-DE', name: 'German' },
  { code: 'it-IT', name: 'Italian' },
  { code: 'pt-BR', name: 'Portuguese' },
  { code: 'hi-IN', name: 'Hindi' },
  { code: 'te-IN', name: 'Telugu' },
  { code: 'ta-IN', name: 'Tamil' },
  { code: 'bn-IN', name: 'Bengali' },
];

export function TranslationManager({ 
  projectId, 
  segments, 
  sourceLanguage, 
  targetLanguage 
}: TranslationManagerProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [selectedTargetLanguage, setSelectedTargetLanguage] = useState(targetLanguage);
  const [translationProgress, setTranslationProgress] = useState(0);
  const [isTranslating, setIsTranslating] = useState(false);

  const translateAllMutation = useMutation({
    mutationFn: async () => {
      setIsTranslating(true);
      setTranslationProgress(0);

      const totalSegments = segments.length;
      let completed = 0;

      for (const segment of segments) {
        try {
          await apiRequest("POST", `/api/captions/${segment.id}/translate`, {
            targetLanguage: selectedTargetLanguage,
            sourceLanguage,
          });
          
          completed++;
          setTranslationProgress((completed / totalSegments) * 100);
        } catch (error) {
          console.error(`Translation failed for segment ${segment.id}:`, error);
        }
      }

      setIsTranslating(false);
      return { completed, total: totalSegments };
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
      toast({
        title: "Translation Complete",
        description: `${result.completed} of ${result.total} segments translated successfully.`,
      });
    },
    onError: (error: any) => {
      setIsTranslating(false);
      toast({
        title: "Translation Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  const retranslateSegmentMutation = useMutation({
    mutationFn: async (segmentId: string) => {
      const response = await apiRequest("POST", `/api/captions/${segmentId}/translate`, {
        targetLanguage: selectedTargetLanguage,
        sourceLanguage,
        force: true,
      });
      return response.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
      toast({
        title: "Retranslation Complete",
        description: "The segment has been retranslated successfully.",
      });
    },
  });

  const getLanguageName = (code: string) => {
    return languages.find(lang => lang.code === code)?.name || code;
  };

  const getTranslationStats = () => {
    const translated = segments.filter(s => s.translatedText?.trim()).length;
    const total = segments.length;
    return { translated, total, percentage: total > 0 ? (translated / total) * 100 : 0 };
  };

  const stats = getTranslationStats();

  return (
    <Card data-testid="card-translation-manager">
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <i className="fas fa-language text-primary"></i>
          <span>Translation Manager</span>
        </CardTitle>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Language Selection */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              Source Language
            </label>
            <div className="px-3 py-2 bg-muted rounded-md text-sm text-muted-foreground">
              {getLanguageName(sourceLanguage)}
            </div>
          </div>
          
          <div>
            <label className="text-sm font-medium text-foreground mb-2 block">
              Target Language
            </label>
            <Select value={selectedTargetLanguage} onValueChange={setSelectedTargetLanguage}>
              <SelectTrigger data-testid="select-target-language">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {languages
                  .filter(lang => lang.code !== sourceLanguage)
                  .map((language) => (
                    <SelectItem key={language.code} value={language.code}>
                      {language.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Translation Progress */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-medium text-foreground">Translation Progress</h4>
            <span className="text-sm text-muted-foreground" data-testid="text-translation-stats">
              {stats.translated} / {stats.total} segments
            </span>
          </div>
          
          <Progress 
            value={isTranslating ? translationProgress : stats.percentage} 
            className="h-2"
            data-testid="progress-translation"
          />
          
          {isTranslating && (
            <p className="text-sm text-muted-foreground text-center">
              Translating segments... {Math.round(translationProgress)}%
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col space-y-3">
          <Button
            onClick={() => translateAllMutation.mutate()}
            disabled={isTranslating || segments.length === 0}
            className="w-full"
            data-testid="button-translate-all"
          >
            {isTranslating ? (
              <>
                <div className="animate-spin w-4 h-4 border-2 border-current border-t-transparent rounded-full mr-2" />
                Translating...
              </>
            ) : (
              <>
                <i className="fas fa-language mr-2"></i>
                Translate All Segments
              </>
            )}
          </Button>

          {stats.translated > 0 && (
            <Button
              variant="outline"
              onClick={() => translateAllMutation.mutate()}
              disabled={isTranslating}
              className="w-full"
              data-testid="button-retranslate-all"
            >
              <i className="fas fa-redo mr-2"></i>
              Retranslate All
            </Button>
          )}
        </div>

        {/* Translation Quality Settings */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Quality Settings</h4>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground">Context Preservation</span>
              <div className="flex items-center space-x-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  defaultValue="85"
                  className="w-16 h-1"
                  data-testid="slider-context-preservation"
                />
                <span className="text-xs text-muted-foreground w-8">85%</span>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <span className="text-sm text-foreground">Emotion Retention</span>
              <div className="flex items-center space-x-2">
                <input
                  type="range"
                  min="0"
                  max="100"
                  defaultValue="92"
                  className="w-16 h-1"
                  data-testid="slider-emotion-retention"
                />
                <span className="text-xs text-muted-foreground w-8">92%</span>
              </div>
            </div>
          </div>
        </div>

        {/* Translation Tips */}
        <div className="bg-muted p-3 rounded-lg">
          <h5 className="text-xs font-medium text-foreground mb-2 uppercase tracking-wider">
            Translation Tips
          </h5>
          <ul className="text-xs text-muted-foreground space-y-1">
            <li>• Review translations for cultural context and accuracy</li>
            <li>• Emotion markers help preserve the original tone</li>
            <li>• Use voice previews to test pronunciation</li>
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}
