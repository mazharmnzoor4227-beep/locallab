import React, { useMemo, type ReactNode } from 'react';
import { Text, View, type TextStyle, type ViewStyle } from 'react-native';
import { useMarkdown, Renderer } from 'react-native-marked';
import { CodeBlock } from './CodeBlock';
import { useTheme, type AstryxColors } from '../../theme';

class AstryxMarkdownRenderer extends Renderer {
  private keyCounter = 0;
  private palette: AstryxColors;

  constructor(palette: AstryxColors) {
    super();
    this.palette = palette;
  }

  getKey(): string {
    return `md-${this.keyCounter++}`;
  }

  text(text: string | ReactNode[], styles?: TextStyle): ReactNode {
    return (
      <Text key={this.getKey()} style={styles}>
        {text}
      </Text>
    );
  }

  codespan(text: string, styles?: TextStyle): ReactNode {
    return (
      <Text
        key={this.getKey()}
        style={[
          styles,
          {
            backgroundColor: this.palette.codeHeaderBg,
            color: this.palette.text,
          },
        ]}
      >
        {` ${text} `}
      </Text>
    );
  }

  code(
    text: string,
    language?: string,
    containerStyle?: ViewStyle,
  ): ReactNode {
    return (
      <View key={this.getKey()} style={containerStyle}>
        <CodeBlock code={text} language={language} />
      </View>
    );
  }
}

interface Props {
  children: string;
}

export const MarkdownContent: React.FC<Props> = ({ children }) => {
  const { colors, type } = useTheme();

  const renderer = useMemo(() => new AstryxMarkdownRenderer(colors), [colors]);

  const styles = useMemo(
    () => ({
      text: {
        ...type.body,
        color: colors.text,
      },
      paragraph: {
        marginVertical: 3,
      },
      h1: {
        fontSize: type.title.fontSize,
        fontWeight: '700' as const,
        color: colors.text,
        marginVertical: 6,
      },
      h2: {
        fontSize: type.section.fontSize + 1,
        fontWeight: '600' as const,
        color: colors.text,
        marginVertical: 5,
      },
      h3: {
        fontSize: type.section.fontSize,
        fontWeight: '600' as const,
        color: colors.text,
        marginVertical: 4,
      },
      strong: {
        fontWeight: '700' as const,
        color: colors.text,
      },
      em: {
        fontStyle: 'italic' as const,
        color: colors.text,
      },
      codespan: {
        fontFamily: type.mono.fontFamily,
        fontSize: type.mono.fontSize,
      },
      link: {
        color: colors.accent,
        textDecorationLine: 'underline' as const,
      },
      blockquote: {
        borderLeftWidth: 3,
        borderLeftColor: colors.accent,
        paddingLeft: 10,
        marginVertical: 6,
      },
      list: {
        marginVertical: 4,
      },
      li: {
        ...type.body,
        color: colors.text,
      },
    }),
    [colors, type],
  );

  const elements = useMarkdown(children || '', {
    renderer,
    styles,
    colorScheme: colors.mode,
  });

  return <View>{elements}</View>;
};
