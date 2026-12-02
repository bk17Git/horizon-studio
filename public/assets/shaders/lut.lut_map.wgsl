struct EntryPointParams_std140_0
{
    @align(16) strength_0 : f32,
};

@binding(0) @group(0) var<uniform> entryPointParams_0 : EntryPointParams_std140_0;
@binding(1) @group(0) var entryPointParams_original_0 : texture_2d<f32>;

@binding(2) @group(0) var entryPointParams_lut_0 : texture_3d<f32>;

@binding(3) @group(0) var entryPointParams_sampler_0 : sampler;

@binding(4) @group(0) var entryPointParams_output_0 : texture_storage_2d<rgba16float, write>;

fn is_outside_texture_0( gid_0 : vec2<u32>,  original_0 : texture_2d<f32>) -> bool
{
    var w_0 : f32;
    var h_0 : f32;
    {var dim = textureDimensions((original_0));((w_0)) = f32(dim.x);((h_0)) = f32(dim.y);};
    var _S1 : bool;
    if(f32(gid_0.x) >= w_0)
    {
        _S1 = true;
    }
    else
    {
        _S1 = f32(gid_0.y) >= h_0;
    }
    return _S1;
}

fn unpremultiplied_0( color_0 : vec4<f32>) -> vec3<f32>
{
    var _S2 : f32 = color_0.w;
    var _S3 : vec3<f32>;
    if(_S2 > 0.0f)
    {
        _S3 = color_0.xyz / vec3<f32>(_S2);
    }
    else
    {
        _S3 = vec3<f32>(0.0f);
    }
    return _S3;
}

fn sample_lut_0( lut_0 : texture_3d<f32>,  sampler_0 : sampler,  color_1 : vec3<f32>,  dimensions_0 : vec3<f32>) -> vec3<f32>
{
    return (textureSampleLevel((lut_0), (sampler_0), (color_1 * (dimensions_0 - vec3<f32>(1.0f)) / dimensions_0 + vec3<f32>(0.5f) / dimensions_0), (0.0f))).xyz;
}

fn edge_slope_0( lut_1 : texture_3d<f32>,  sampler_1 : sampler,  edge_0 : vec3<f32>,  atEdge_0 : vec3<f32>,  inward_0 : vec3<f32>,  dimensions_1 : vec3<f32>) -> vec3<f32>
{
    var _S4 : vec3<f32> = vec3<f32>(3.0f);
    return (_S4 * atEdge_0 + sample_lut_0(lut_1, sampler_1, edge_0 + inward_0, dimensions_1) - sample_lut_0(lut_1, sampler_1, edge_0 + vec3<f32>(2.0f) * inward_0, dimensions_1) - _S4 * sample_lut_0(lut_1, sampler_1, edge_0 + _S4 * inward_0, dimensions_1)) / vec3<f32>(10.0f);
}

@compute
@workgroup_size(16, 16, 1)
fn lut_map(@builtin(global_invocation_id) gid_1 : vec3<u32>)
{
    var gid_2 : vec2<u32> = gid_1.xy;
    if(is_outside_texture_0(gid_2, entryPointParams_original_0))
    {
        return;
    }
    var _S5 : vec3<i32> = vec3<i32>(vec3<u32>(gid_2, u32(0)));
    var _S6 : vec4<f32> = (textureLoad((entryPointParams_original_0), ((_S5)).xy, ((_S5)).z));
    var opaque_0 : vec3<f32> = unpremultiplied_0(_S6);
    var inRange_0 : vec3<f32> = saturate(opaque_0);
    var dimensions_2 : vec3<f32>;
    var _S7 : f32 = dimensions_2[i32(0)];
    var _S8 : f32 = dimensions_2[i32(1)];
    var _S9 : f32 = dimensions_2[i32(2)];
    {var dim = textureDimensions((entryPointParams_lut_0));((_S7)) = f32(dim.x);((_S8)) = f32(dim.y);((_S9)) = f32(dim.z);};
    dimensions_2[i32(0)] = _S7;
    dimensions_2[i32(1)] = _S8;
    dimensions_2[i32(2)] = _S9;
    var mapped_0 : vec3<f32> = sample_lut_0(entryPointParams_lut_0, entryPointParams_sampler_0, inRange_0, dimensions_2);
    var _S10 : vec3<f32> = opaque_0 - inRange_0;
    var _S11 : mat3x3<f32> = mat3x3<f32>(1.0f, 0.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 0.0f, 1.0f);
    var axis_0 : i32 = i32(0);
    var graded_0 : vec3<f32> = mapped_0;
    for(;;)
    {
        if(axis_0 < i32(3))
        {
        }
        else
        {
            break;
        }
        var _S12 : i32 = axis_0;
        if((_S10[axis_0]) == 0.0f)
        {
            axis_0 = axis_0 + i32(1);
            continue;
        }
        var texelsPerUnit_0 : f32 = dimensions_2[axis_0] - 1.0f;
        graded_0 = graded_0 + edge_slope_0(entryPointParams_lut_0, entryPointParams_sampler_0, inRange_0, mapped_0, _S11[axis_0] * vec3<f32>((f32(- (i32(sign((_S10[_S12]))))) / texelsPerUnit_0)), dimensions_2) * vec3<f32>(abs(_S10[_S12])) * vec3<f32>(texelsPerUnit_0);
        axis_0 = axis_0 + i32(1);
    }
    var _S13 : f32 = _S6.w;
    textureStore((entryPointParams_output_0), (gid_2), (vec4<f32>(vec3<f32>(_S13) * mix(opaque_0, graded_0, vec3<f32>(entryPointParams_0.strength_0)), _S13)));
    return;
}

