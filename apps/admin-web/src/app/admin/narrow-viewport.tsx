import { View, Text, Dimensions } from 'react-native';

const NARROW_BREAKPOINT = 900;

function isNarrow(): boolean {
  const width = Dimensions.get('window').width;
  return typeof width === 'number' ? width < NARROW_BREAKPOINT : true;
}

/** Admin console gate: under 900px show a clear notice instead of the layout. */
export default function AdminNarrowViewportNotice() {
  if (!isNarrow()) return null;
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text variant="bodySmall" color="textSecondary" align="center">
        Please use a computer to open the admin console.
      </Text>
    </View>
  );
}
